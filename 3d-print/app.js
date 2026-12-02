(function () {
  'use strict';

  var STORAGE_KEY = '3d-print-v1';
  var SCHEMA_VERSION = 1;
  var FILAMENT_SORT_INTERVAL_MS = 24 * 60 * 60 * 1000;
  var DEFAULT_FILAMENT_HEXES = [
    '#8B4513', '#D4A574', '#9C27B0', '#1A237E', '#1B5E20', '#C62828', '#F57C00', '#F9D71C',
    '#E91E8C', '#00ACC1', '#FFFFFF', '#212121', '#78909C', '#5D4037', '#7E57C2', '#3949AB',
    '#00897B', '#AED581', '#FF7043', '#FFD54F', '#4FC3F7', '#F06292', '#8BC34A', '#FFEB3B'
  ];
  var STATUS_LABELS = {
    queued: 'To print',
    waitlisted: 'Waitlisted',
    ready: 'On deck',
    again: 'Will print again',
    done: 'Done'
  };
  var OPEN_STATUS_ORDER = ['ready', 'queued', 'waitlisted', 'again'];

  var state = {
    version: SCHEMA_VERSION,
    items: [],
    printers: [],
    timers: [],
    history: [],
    categories: [],
    filamentColors: [],
    filamentColorSortAt: 0,
    statusFilter: 'all',
    categoryFilter: 'all',
    keepAddSelections: false,
    lastAddSelections: null,
    itemSort: 'custom',
    historySort: 'closed-newest'
  };

  var currentView = 'queue';
  var doneExpanded = false;
  var toastTimer = null;
  var tickTimer = null;
  var pendingImport = null;
  var editingItemId = null;
  var editingDraft = null;
  var editingPrinterId = null;
  var sendTargetItemId = null;
  var pendingSliceItemId = null;
  var pendingReprintItemId = null;
  var pendingCloseOutItemId = null;
  var pendingFinishedItemId = null;
  var pendingFinishTimerContext = null;
  var pendingRatingHistoryId = null;
  var pendingRatingSelection = 0;
  var pendingWouldPrintAgain = null;
  var fcpUiBound = false;
  var filamentPickerState = { h: 30, s: 1, v: 1, confirmLabel: 'Add color', onConfirm: null };

  var quickUi = {
    priority: 0,
    categories: new Set(),
    filament: new Set(),
    categoryAdding: false,
    plateCount: 1,
    paid: false,
    ams: false,
    printerId: null
  };
  var editorCategoryAdding = false;
  var bulkPlateCategorySelected = new Set();
  var bulkPlateCategoryAdding = false;

  function uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k === 'html') node.innerHTML = attrs[k];
        else if (k.startsWith('on') && typeof attrs[k] === 'function') {
          node.addEventListener(k.slice(2).toLowerCase(), attrs[k]);
        } else if (k === 'dataset') Object.assign(node.dataset, attrs[k]);
        else if (attrs[k] === false || attrs[k] == null) return;
        else node.setAttribute(k, attrs[k]);
      });
    }
    if (children) {
      (Array.isArray(children) ? children : [children]).forEach(function (c) {
        if (c == null || c === false) return;
        node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
      });
    }
    return node;
  }

  function showToast(msg, opts) {
    opts = opts || {};
    var toast = document.getElementById('toast');
    var msgEl = document.getElementById('toastMsg');
    if (!toast || !msgEl) return;
    msgEl.textContent = msg;
    toast.classList.toggle('error', !!opts.error);
    toast.classList.add('open');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove('open'); }, opts.duration || 2200);
  }

  function openModal(id) {
    var m = document.getElementById(id);
    if (m) m.classList.add('open');
  }

  function closeModal(id) {
    var m = document.getElementById(id);
    if (m) m.classList.remove('open');
  }

  function normalizeFilamentHex(hex) {
    var s = (hex || '').trim().toUpperCase();
    if (/^#[0-9A-F]{6}$/.test(s)) return s;
    if (/^#[0-9A-F]{3}$/.test(s)) {
      return '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
    }
    return '#888888';
  }

  function filamentTipColor(hex) {
    var h = normalizeFilamentHex(hex).slice(1);
    var r = parseInt(h.slice(0, 2), 16);
    var g = parseInt(h.slice(2, 4), 16);
    var b = parseInt(h.slice(4, 6), 16);
    var factor = 0.78;
    return '#' + [r, g, b].map(function (n) {
      return Math.max(0, Math.min(255, Math.round(n * factor))).toString(16).padStart(2, '0');
    }).join('').toUpperCase();
  }

  function isLightFilament(hex) {
    var h = normalizeFilamentHex(hex).slice(1);
    var r = parseInt(h.slice(0, 2), 16);
    var g = parseInt(h.slice(2, 4), 16);
    var b = parseInt(h.slice(4, 6), 16);
    return (r * 299 + g * 587 + b * 114) / 1000 > 200;
  }

  function normalizeLink(url) {
    var s = (url || '').trim();
    if (!s) return '';
    if (/^https?:\/\//i.test(s)) return s;
    return 'https://' + s;
  }

  function isValidLink(url) {
    if (!url) return true;
    try {
      var u = new URL(url);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch (e) {
      return false;
    }
  }

  function extractShareUrl(raw) {
    var s = (raw || '').trim();
    if (!s) return '';
    var m = s.match(/https?:\/\/[^\s<>"']+/i);
    if (m) {
      var fromText = normalizeLink(m[0].replace(/[.,;:!?)]+$/, ''));
      return isValidLink(fromText) ? fromText : '';
    }
    if (!/\s/.test(s) && /^(www\.)?[\w.-]+\.[a-z]{2,}([/?#].*)?$/i.test(s)) {
      var bare = normalizeLink(s);
      return isValidLink(bare) ? bare : '';
    }
    return '';
  }

  var SHARE_PAGE_URL = 'https://mathoose.github.io/cursor-apps/3d-print/?url=';

  function applyIncomingLink(raw, opts) {
    opts = opts || {};
    var url = extractShareUrl(raw);
    if (!url) return false;
    var linkInput = document.getElementById('quickLink');
    var titleInput = document.getElementById('quickTitle');
    if (!linkInput) return false;
    if (typeof setView === 'function') setView('queue');
    else {
      currentView = 'queue';
      document.querySelectorAll('.view').forEach(function (v) {
        v.classList.toggle('active', v.getAttribute('data-view') === 'queue');
      });
    }
    linkInput.value = url;
    if (titleInput) {
      titleInput.focus();
      if (titleInput.scrollIntoView) {
        titleInput.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
    }
    if (!opts.silent) showToast('Link ready — add a title');
    return true;
  }

  function consumeViewQuery() {
    try {
      var params = new URLSearchParams(window.location.search);
      if (params.get('url') || params.get('link') || params.get('text')) return;
      var view = params.get('view');
      if (view === 'queue' || view === 'printers' || view === 'optimal') setView(view);
    } catch (e) {
      console.error(e);
    }
  }

  function consumeShareQuery() {
    try {
      var params = new URLSearchParams(window.location.search);
      var raw = params.get('url') || params.get('link') || params.get('text') || '';
      if (!raw) return;
      applyIncomingLink(raw);
      if (window.history && window.history.replaceState) {
        window.history.replaceState({}, '', window.location.pathname + window.location.hash);
      }
    } catch (e) {
      console.error(e);
    }
  }

  function pasteLinkFromClipboard() {
    function applyText(text) {
      if (!extractShareUrl(text)) {
        showToast('No link on the clipboard', { error: true });
        return;
      }
      applyIncomingLink(text);
    }
    if (navigator.clipboard && navigator.clipboard.readText) {
      navigator.clipboard.readText().then(applyText).catch(function () {
        showToast('Allow paste, or paste into the link field', { error: true });
      });
      return;
    }
    showToast('Paste into the link field', { error: true });
  }

  function linkLabel(url) {
    try {
      var u = new URL(url);
      if (/instagram\.com/i.test(u.hostname)) return 'Instagram';
      return u.hostname.replace(/^www\./, '');
    } catch (e) {
      return 'Open link';
    }
  }

  function normalizeCategoryIds(ids) {
    if (!Array.isArray(ids)) return [];
    return ids.filter(function (id) { return typeof id === 'string' && id; });
  }

  function normalizeFilamentColorIds(ids, legacyId) {
    var out = normalizeCategoryIds(ids);
    if (!out.length && legacyId) out = [legacyId];
    return out;
  }

  function normalizePlate(p) {
    return {
      id: p.id || uid('pl'),
      name: (p.name || '').trim() || 'Plate',
      done: !!p.done,
      categoryIds: normalizeCategoryIds(p.categoryIds),
      filamentColorIds: normalizeFilamentColorIds(p.filamentColorIds)
    };
  }

  function normalizeItem(t) {
    var status = t.status;
    if (!STATUS_LABELS[status]) {
      status = t.completed || t.done ? 'done' : 'queued';
    }
    var plateCount = Math.max(1, parseInt(t.plateCount, 10) || 1);
    var plates = Array.isArray(t.plates) ? t.plates.map(normalizePlate) : [];
    return {
      id: t.id || uid('item'),
      title: t.title || '',
      notes: t.notes || '',
      link: normalizeLink(t.link),
      priority: typeof t.priority === 'number' ? t.priority : 0,
      status: status,
      waitlistReason: t.waitlistReason || '',
      paid: !!t.paid,
      ams: !!t.ams,
      filamentColorIds: normalizeFilamentColorIds(t.filamentColorIds, t.filamentColorId),
      categoryIds: normalizeCategoryIds(t.categoryIds),
      plateCount: plateCount,
      plates: plates,
      printerId: t.printerId || null,
      estimatedMinutes: t.estimatedMinutes != null ? Math.max(0, parseInt(t.estimatedMinutes, 10) || 0) : null,
      sortOrder: typeof t.sortOrder === 'number' ? t.sortOrder : null,
      createdAt: t.createdAt || new Date().toISOString(),
      updatedAt: t.updatedAt || new Date().toISOString(),
      closedAt: t.closedAt || null
    };
  }

  function normalizePrinter(p) {
    return {
      id: p.id || uid('pr'),
      name: (p.name || '').trim() || 'Printer',
      model: (p.model || '').trim(),
      notes: p.notes || '',
      createdAt: p.createdAt || new Date().toISOString()
    };
  }

  function normalizeTimer(t) {
    return {
      id: t.id || uid('tm'),
      printerId: t.printerId || null,
      itemId: t.itemId || null,
      itemTitle: t.itemTitle || '',
      durationMinutes: Math.max(1, parseInt(t.durationMinutes, 10) || 60),
      startedAt: t.startedAt || new Date().toISOString(),
      endsAt: t.endsAt || new Date(Date.now() + 60 * 60000).toISOString(),
      status: t.status === 'finished' || t.status === 'cancelled' ? t.status : 'running'
    };
  }

  function normalizeHistory(h) {
    var rating = null;
    if (typeof h.rating === 'number') {
      var r = Math.round(h.rating);
      if (r >= 1 && r <= 5) rating = r;
    }
    return {
      id: h.id || uid('hx'),
      printerId: h.printerId || null,
      itemId: h.itemId || null,
      itemTitle: h.itemTitle || 'Print',
      startedAt: h.startedAt || null,
      finishedAt: h.finishedAt || new Date().toISOString(),
      durationMinutes: h.durationMinutes != null ? Math.max(0, parseInt(h.durationMinutes, 10) || 0) : null,
      rating: rating,
      comment: (h.comment || '').trim(),
      wouldPrintAgain: h.wouldPrintAgain === true ? true : (h.wouldPrintAgain === false ? false : null)
    };
  }

  function formatStarRating(rating) {
    if (!rating || rating < 1) return '';
    var n = Math.min(5, Math.max(1, Math.round(rating)));
    var out = '';
    for (var i = 1; i <= 5; i++) out += i <= n ? '★' : '☆';
    return out;
  }

  function normalizeCategory(c) {
    return {
      id: c.id || uid('cat'),
      name: (c.name || '').trim(),
      createdAt: c.createdAt || new Date().toISOString()
    };
  }

  function normalizeFilamentColorDef(c) {
    return {
      id: c.id || uid('fc'),
      hex: normalizeFilamentHex(c.hex),
      name: (c.name || '').trim(),
      useCount: typeof c.useCount === 'number' ? c.useCount : 0,
      createdAt: c.createdAt || new Date().toISOString()
    };
  }

  function ensureFilamentColors() {
    if (!Array.isArray(state.filamentColors)) state.filamentColors = [];
    if (!state.filamentColors.length) {
      state.filamentColors = DEFAULT_FILAMENT_HEXES.map(function (hex, i) {
        return normalizeFilamentColorDef({
          hex: hex,
          createdAt: new Date(Date.now() - i).toISOString()
        });
      });
      state.filamentColorSortAt = Date.now();
    }
  }

  function getFilamentColor(id) {
    return state.filamentColors.find(function (c) { return c.id === id; }) || null;
  }

  function getCategory(id) {
    return state.categories.find(function (c) { return c.id === id; }) || null;
  }

  function getPrinter(id) {
    return state.printers.find(function (p) { return p.id === id; }) || null;
  }

  function getItem(id) {
    return state.items.find(function (t) { return t.id === id; }) || null;
  }

  function maybeReorderFilamentColors() {
    ensureFilamentColors();
    var now = Date.now();
    var lastSort = state.filamentColorSortAt || 0;
    if (now - lastSort < FILAMENT_SORT_INTERVAL_MS) return;
    state.filamentColors.sort(function (a, b) {
      var diff = (b.useCount || 0) - (a.useCount || 0);
      if (diff !== 0) return diff;
      return (a.createdAt || '') < (b.createdAt || '') ? -1 : 1;
    });
    state.filamentColors.forEach(function (c) { c.useCount = 0; });
    state.filamentColorSortAt = now;
    saveState();
  }

  function recordFilamentColorUse(colorId) {
    if (!colorId) return;
    maybeReorderFilamentColors();
    var color = getFilamentColor(colorId);
    if (!color) return;
    color.useCount = (color.useCount || 0) + 1;
  }

  function addFilamentColor(hex, opts) {
    opts = opts || {};
    var normalized = normalizeFilamentHex(hex);
    var existing = state.filamentColors.find(function (c) { return c.hex === normalized; });
    if (existing) return existing.id;
    var id = uid('fc');
    state.filamentColors.push(normalizeFilamentColorDef({
      id: id,
      hex: normalized,
      name: opts.name || '',
      useCount: 0
    }));
    saveState();
    return id;
  }

  function updateFilamentColor(id, patch) {
    var color = getFilamentColor(id);
    if (!color) return;
    if (patch.hex) color.hex = normalizeFilamentHex(patch.hex);
    if (patch.name !== undefined) color.name = (patch.name || '').trim();
    saveState();
  }

  function deleteFilamentColor(id) {
    state.filamentColors = state.filamentColors.filter(function (c) { return c.id !== id; });
    state.items.forEach(function (t) {
      if (Array.isArray(t.filamentColorIds)) {
        t.filamentColorIds = t.filamentColorIds.filter(function (fid) { return fid !== id; });
      }
      (t.plates || []).forEach(function (p) {
        p.filamentColorIds = (p.filamentColorIds || []).filter(function (fid) { return fid !== id; });
      });
    });
    quickUi.filament.delete(id);
    if (editingDraft && Array.isArray(editingDraft.filamentColorIds)) {
      editingDraft.filamentColorIds = editingDraft.filamentColorIds.filter(function (fid) { return fid !== id; });
    }
    saveState();
  }

  function normalizeItemSort(value) {
    if (value === 'added-newest' || value === 'added-oldest') return value;
    if (value === 'closed-newest' || value === 'closed-oldest') return value;
    return 'custom';
  }

  function normalizeHistorySort(value) {
    if (value === 'closed-oldest') return value;
    return 'closed-newest';
  }

  function itemAddedMs(item) {
    var t = Date.parse(item && item.createdAt ? item.createdAt : '');
    return isNaN(t) ? 0 : t;
  }

  function compareItemOrder(a, b) {
    var ao = typeof a.sortOrder === 'number' ? a.sortOrder : Number.MAX_SAFE_INTEGER;
    var bo = typeof b.sortOrder === 'number' ? b.sortOrder : Number.MAX_SAFE_INTEGER;
    if (ao !== bo) return ao - bo;
    var aDone = a.status === 'done';
    var bDone = b.status === 'done';
    if (aDone !== bDone) return aDone ? 1 : -1;
    var prio = b.priority - a.priority;
    if (prio) return prio;
    return a.createdAt < b.createdAt ? -1 : 1;
  }

  function compareItemsByTimeAdded(a, b, newestFirst) {
    var diff = itemAddedMs(a) - itemAddedMs(b);
    if (diff) return newestFirst ? -diff : diff;
    if ((a.id || '') < (b.id || '')) return -1;
    if ((a.id || '') > (b.id || '')) return 1;
    return 0;
  }

  function itemClosedMs(item) {
    var iso = item && item.closedAt ? item.closedAt : (item && item.status === 'done' ? item.updatedAt : '');
    var t = Date.parse(iso || '');
    return isNaN(t) ? 0 : t;
  }

  function compareItemsByClosedAt(a, b, newestFirst) {
    var diff = itemClosedMs(a) - itemClosedMs(b);
    if (diff) return newestFirst ? -diff : diff;
    return compareItemsByTimeAdded(a, b, newestFirst);
  }

  function historyClosedMs(entry) {
    var t = Date.parse(entry && entry.finishedAt ? entry.finishedAt : '');
    return isNaN(t) ? 0 : t;
  }

  function sortHistoryForView(entries) {
    var mode = normalizeHistorySort(state.historySort);
    var newestFirst = mode !== 'closed-oldest';
    return entries.slice().sort(function (a, b) {
      var diff = historyClosedMs(a) - historyClosedMs(b);
      if (diff) return newestFirst ? -diff : diff;
      if ((a.id || '') < (b.id || '')) return -1;
      if ((a.id || '') > (b.id || '')) return 1;
      return 0;
    });
  }

  function ensureItemSortOrders() {
    var open = [];
    var done = [];
    state.items.forEach(function (t) {
      if (t.status === 'done') done.push(t);
      else open.push(t);
    });
    [open, done].forEach(function (group) {
      if (group.every(function (t) { return typeof t.sortOrder === 'number'; })) return;
      group.sort(compareItemOrder);
      group.forEach(function (t, i) { t.sortOrder = i; });
    });
  }

  function sortItems(items) {
    ensureItemSortOrders();
    return items.slice().sort(compareItemOrder);
  }

  function sortItemsForView(items) {
    var mode = normalizeItemSort(state.itemSort);
    if (mode === 'added-newest') {
      return items.slice().sort(function (a, b) { return compareItemsByTimeAdded(a, b, true); });
    }
    if (mode === 'added-oldest') {
      return items.slice().sort(function (a, b) { return compareItemsByTimeAdded(a, b, false); });
    }
    if (mode === 'closed-newest') {
      return items.slice().sort(function (a, b) { return compareItemsByClosedAt(a, b, true); });
    }
    if (mode === 'closed-oldest') {
      return items.slice().sort(function (a, b) { return compareItemsByClosedAt(a, b, false); });
    }
    return sortItems(items);
  }

  function repositionItemByPriority(item) {
    var siblings = sortItems(state.items.filter(function (t) {
      return (t.status === 'done') === (item.status === 'done') && t.id !== item.id;
    }));
    var insertIdx = siblings.length;
    if (item.priority > 0) {
      for (var i = 0; i < siblings.length; i++) {
        if (siblings[i].priority < item.priority) {
          insertIdx = i;
          break;
        }
      }
    }
    siblings.splice(insertIdx, 0, item);
    siblings.forEach(function (t, i) { t.sortOrder = i; });
  }

  function moveItemToTop(item) {
    var siblings = sortItems(state.items.filter(function (t) {
      return (t.status === 'done') === (item.status === 'done') && t.id !== item.id;
    }));
    siblings.unshift(item);
    siblings.forEach(function (t, i) { t.sortOrder = i; });
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        version: SCHEMA_VERSION,
        items: state.items,
        printers: state.printers,
        timers: state.timers,
        history: state.history,
        categories: state.categories,
        filamentColors: state.filamentColors,
        filamentColorSortAt: state.filamentColorSortAt,
        statusFilter: state.statusFilter,
        categoryFilter: state.categoryFilter,
        itemSort: state.itemSort,
        historySort: state.historySort,
        keepAddSelections: !!state.keepAddSelections,
        lastAddSelections: state.lastAddSelections
      }));
    } catch (e) {
      console.error(e);
      showToast('Could not save', { error: true });
    }
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        ensureFilamentColors();
        return;
      }
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return;
      if (Array.isArray(parsed.items)) state.items = parsed.items.map(normalizeItem);
      if (Array.isArray(parsed.printers)) state.printers = parsed.printers.map(normalizePrinter);
      if (Array.isArray(parsed.timers)) state.timers = parsed.timers.map(normalizeTimer);
      if (Array.isArray(parsed.history)) state.history = parsed.history.map(normalizeHistory);
      if (Array.isArray(parsed.categories)) state.categories = parsed.categories.map(normalizeCategory);
      if (Array.isArray(parsed.filamentColors)) {
        state.filamentColors = parsed.filamentColors.map(normalizeFilamentColorDef);
      }
      if (typeof parsed.filamentColorSortAt === 'number') state.filamentColorSortAt = parsed.filamentColorSortAt;
      if (typeof parsed.statusFilter === 'string') state.statusFilter = parsed.statusFilter;
      if (typeof parsed.categoryFilter === 'string') state.categoryFilter = parsed.categoryFilter;
      state.itemSort = normalizeItemSort(parsed.itemSort);
      state.historySort = normalizeHistorySort(parsed.historySort);
      state.keepAddSelections = !!parsed.keepAddSelections;
      if (parsed.lastAddSelections && typeof parsed.lastAddSelections === 'object') {
        state.lastAddSelections = parsed.lastAddSelections;
      }
      ensureItemSortOrders();
      ensureFilamentColors();
      maybeReorderFilamentColors();
    } catch (e) {
      console.error(e);
      showToast('Could not load saved data', { error: true });
      ensureFilamentColors();
    }
  }

  function addCategory(name, opts) {
    opts = opts || {};
    var trimmed = (name || '').trim();
    if (!trimmed) return null;
    var existing = state.categories.find(function (c) {
      return c.name.toLowerCase() === trimmed.toLowerCase();
    });
    if (existing) {
      if (!opts.silent) showToast('Category already exists', { error: true });
      return existing.id;
    }
    var id = uid('cat');
    var cat = normalizeCategory({ id: id, name: trimmed });
    if (opts.prepend) state.categories.unshift(cat);
    else state.categories.push(cat);
    if (!opts.deferSave) saveState();
    if (!opts.silent) showToast('Added category: ' + trimmed);
    return id;
  }

  function deleteCategory(id) {
    state.categories = state.categories.filter(function (c) { return c.id !== id; });
    state.items.forEach(function (t) {
      t.categoryIds = (t.categoryIds || []).filter(function (cid) { return cid !== id; });
      (t.plates || []).forEach(function (p) {
        p.categoryIds = (p.categoryIds || []).filter(function (cid) { return cid !== id; });
      });
    });
    quickUi.categories.delete(id);
    saveState();
  }

  function moveCategory(index, delta) {
    var next = index + delta;
    if (next < 0 || next >= state.categories.length) return;
    var arr = state.categories;
    var tmp = arr[index];
    arr[index] = arr[next];
    arr[next] = tmp;
    saveState();
  }

  /** Move recently used categories to the front of the picker list (order is persisted). */
  function bumpCategoriesRecentlyUsed(ids) {
    var used = normalizeCategoryIds(ids);
    if (!used.length || !state.categories.length) return;
    var usedSet = {};
    used.forEach(function (id) { usedSet[id] = true; });
    var front = [];
    var rest = [];
    used.forEach(function (id) {
      var cat = getCategory(id);
      if (cat) front.push(cat);
    });
    state.categories.forEach(function (cat) {
      if (!usedSet[cat.id]) rest.push(cat);
    });
    state.categories = front.concat(rest);
  }

  function addBulkCategories(text) {
    var names = String(text || '')
      .split(/[\n,]+/)
      .map(function (s) { return s.trim(); })
      .filter(Boolean);
    var added = 0;
    names.forEach(function (name) {
      var before = state.categories.length;
      addCategory(name, { silent: true, deferSave: true });
      if (state.categories.length > before) added++;
    });
    saveState();
    if (!added) showToast('All names already exist', { error: true });
    else showToast('Added ' + added + ' categor' + (added === 1 ? 'y' : 'ies'));
    return added;
  }

  function makePlates(count, categoryIds) {
    var n = Math.max(1, parseInt(count, 10) || 1);
    var cats = normalizeCategoryIds(categoryIds);
    var plates = [];
    for (var i = 1; i <= n; i++) {
      plates.push(normalizePlate({
        name: 'Plate ' + i,
        categoryIds: cats.slice()
      }));
    }
    return plates;
  }

  function syncPlateCountFromPlates(draft) {
    if (!draft) return;
    if (draft.plates && draft.plates.length) {
      draft.plateCount = Math.max(draft.plateCount || 1, draft.plates.length);
    }
  }

  function addItem(partial) {
    var plateCount = Math.max(1, parseInt(partial.plateCount, 10) || 1);
    var plates = Array.isArray(partial.plates) ? partial.plates.map(normalizePlate) : makePlates(plateCount, partial.categoryIds);
    var item = normalizeItem({
      title: partial.title,
      notes: partial.notes || '',
      link: partial.link || '',
      priority: partial.priority || 0,
      status: partial.status || 'queued',
      waitlistReason: partial.waitlistReason || '',
      paid: !!partial.paid,
      ams: !!partial.ams,
      filamentColorIds: partial.filamentColorIds || [],
      categoryIds: partial.categoryIds || [],
      plateCount: plateCount,
      plates: plates,
      printerId: partial.printerId || null,
      estimatedMinutes: partial.estimatedMinutes
    });
    state.items.push(item);
    repositionItemByPriority(item);
    saveState();
    return item;
  }

  function updateItemFromDraft() {
    if (!editingDraft || !editingItemId) return false;
    var item = getItem(editingItemId);
    if (!item) return false;
    var title = (editingDraft.title || '').trim();
    if (!title) {
      showToast('Enter a title', { error: true });
      return false;
    }
    var link = normalizeLink(editingDraft.link);
    if (link && !isValidLink(link)) {
      showToast('Link must be a valid http(s) URL', { error: true });
      return false;
    }
    var prevPriority = item.priority;
    var prevStatus = item.status;
    item.title = title;
    item.notes = editingDraft.notes || '';
    item.link = link;
    item.priority = editingDraft.priority || 0;
    item.status = editingDraft.status || 'queued';
    item.waitlistReason = item.status === 'waitlisted' ? (editingDraft.waitlistReason || '') : '';
    item.paid = !!editingDraft.paid;
    item.ams = !!editingDraft.ams;
    item.filamentColorIds = normalizeFilamentColorIds(editingDraft.filamentColorIds);
    item.categoryIds = normalizeCategoryIds(editingDraft.categoryIds);
    item.plateCount = Math.max(1, parseInt(editingDraft.plateCount, 10) || 1);
    item.plates = (editingDraft.plates || []).map(normalizePlate);
    item.printerId = editingDraft.printerId || null;
    item.estimatedMinutes = editingDraft.estimatedMinutes;
    item.updatedAt = new Date().toISOString();
    if (item.priority !== prevPriority || (item.status === 'done') !== (prevStatus === 'done')) {
      repositionItemByPriority(item);
    }
    item.filamentColorIds.forEach(recordFilamentColorUse);
    saveState();
    return true;
  }

  function deleteItem(id) {
    state.items = state.items.filter(function (t) { return t.id !== id; });
    saveState();
  }

  function getRunningTimer(itemId) {
    return state.timers.find(function (t) {
      return t.status === 'running' && t.itemId === itemId;
    }) || null;
  }

  function itemHasRunningTimer(itemId) {
    return !!getRunningTimer(itemId);
  }

  function timerProgress(timer) {
    var ends = new Date(timer.endsAt).getTime();
    var starts = new Date(timer.startedAt).getTime();
    var remaining = ends - Date.now();
    var total = Math.max(ends - starts, 1);
    return {
      remaining: remaining,
      progress: Math.max(0, Math.min(1, 1 - remaining / total))
    };
  }

  function toggleItemDone(id) {
    var item = getItem(id);
    if (!item) return;
    if (item.status === 'done') {
      item.status = 'queued';
      item.closedAt = null;
      item.updatedAt = new Date().toISOString();
      repositionItemByPriority(item);
      saveState();
      return;
    }
    var runningTimer = getRunningTimer(id);
    if (runningTimer) {
      finishTimer(runningTimer.id, false);
      return;
    }
    openCloseOutChoice(item);
  }

  function cloneItemForReprint(item) {
    return {
      title: item.title,
      notes: item.notes || '',
      link: item.link || '',
      priority: item.priority || 0,
      status: 'again',
      paid: !!item.paid,
      ams: !!item.ams,
      filamentColorIds: (item.filamentColorIds || []).slice(),
      categoryIds: (item.categoryIds || []).slice(),
      plateCount: item.plateCount || 1,
      plates: (item.plates || []).map(function (p) {
        return normalizePlate({
          name: p.name,
          done: false,
          categoryIds: p.categoryIds,
          filamentColorIds: p.filamentColorIds
        });
      }),
      printerId: item.printerId || null,
      estimatedMinutes: item.estimatedMinutes
    };
  }

  function markItemDone(item, closedAtIso) {
    if (!item) return;
    item.status = 'done';
    item.waitlistReason = '';
    item.closedAt = closedAtIso || new Date().toISOString();
    item.updatedAt = new Date().toISOString();
    repositionItemByPriority(item);
    state.timers = state.timers.filter(function (t) {
      return !(t.status === 'running' && t.itemId === item.id);
    });
  }

  function dismissCloseOutChoice() {
    pendingCloseOutItemId = null;
    closeModal('closeOutModal');
  }

  function openCloseOutChoice(item) {
    if (!item) return;
    pendingCloseOutItemId = item.id;
    var lead = document.getElementById('closeOutLead');
    if (lead) lead.textContent = '“' + item.title + '” — printing or finished?';
    openModal('closeOutModal');
  }

  function closeOutChoosePrinting() {
    var itemId = pendingCloseOutItemId;
    dismissCloseOutChoice();
    if (!itemId) return;
    openCloseOutPrinterModal(itemId);
  }

  function closeOutChooseFinished() {
    var item = getItem(pendingCloseOutItemId);
    dismissCloseOutChoice();
    if (!item) return;
    openPrintFinishedModal(item);
  }

  function dismissCloseOutPrinter() {
    pendingCloseOutItemId = null;
    closeModal('closeOutPrinterModal');
  }

  function openCloseOutPrinterModal(itemId) {
    var item = getItem(itemId);
    if (!item) return;
    if (!state.printers.length) {
      showToast('Add a printer first', { error: true });
      setView('printers');
      openPrinterEditor(null);
      return;
    }
    pendingCloseOutItemId = itemId;
    var lead = document.getElementById('closeOutPrinterLead');
    if (lead) lead.textContent = 'Which printer is printing “' + item.title + '”?';
    var list = document.getElementById('closeOutPrinterList');
    if (list) {
      list.innerHTML = '';
      state.printers.forEach(function (p) {
        var current = item.printerId === p.id;
        var btn = el('button', {
          type: 'button',
          class: 'slice-printer-btn' + (current ? ' current' : ''),
          onClick: function () {
            var targetId = pendingCloseOutItemId;
            pendingCloseOutItemId = null;
            var target = getItem(targetId);
            if (target) target.printerId = p.id;
            closeModal('closeOutPrinterModal');
            saveState();
            if (targetId) openStartPrintModal(targetId);
            render();
          }
        });
        btn.appendChild(el('span', { text: p.name }));
        if (p.model) btn.appendChild(el('span', { class: 'slice-printer-meta', text: p.model }));
        else if (current) btn.appendChild(el('span', { class: 'slice-printer-meta', text: 'Already planned' }));
        list.appendChild(btn);
      });
    }
    openModal('closeOutPrinterModal');
  }

  function resetPrintFinishedModal() {
    pendingRatingSelection = 0;
    pendingWouldPrintAgain = null;
    pendingRatingHistoryId = null;
    var comment = document.getElementById('printRatingComment');
    if (comment) comment.value = '';
    syncPrintRatingStars(0);
    syncWouldPrintAgainButtons(null);
    syncPrintFinishedContinue();
  }

  function dismissPrintFinishedModal() {
    pendingFinishedItemId = null;
    pendingFinishTimerContext = null;
    resetPrintFinishedModal();
    closeModal('printRatingModal');
  }

  function openPrintFinishedModal(item, context) {
    if (!item) return;
    pendingFinishedItemId = item.id;
    pendingFinishTimerContext = context || null;
    resetPrintFinishedModal();
    var lead = document.getElementById('printRatingLead');
    if (lead) lead.textContent = 'How did “' + item.title + '” turn out?';
    openModal('printRatingModal');
  }

  function syncPrintRatingStars(n) {
    pendingRatingSelection = n;
    document.querySelectorAll('#printRatingStars .print-rating-star').forEach(function (btn) {
      var v = parseInt(btn.dataset.stars, 10);
      var on = n > 0 && v <= n;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    syncPrintFinishedContinue();
  }

  function syncWouldPrintAgainButtons(value) {
    pendingWouldPrintAgain = value === true ? true : (value === false ? false : null);
    document.querySelectorAll('.print-again-btn').forEach(function (btn) {
      var yes = btn.dataset.value === 'yes';
      var on = pendingWouldPrintAgain === true && yes || pendingWouldPrintAgain === false && !yes;
      btn.classList.toggle('selected', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    syncPrintFinishedContinue();
  }

  function syncPrintFinishedContinue() {
    var hasAgain = pendingWouldPrintAgain === true || pendingWouldPrintAgain === false;
    var cont = document.getElementById('printRatingContinue');
    if (cont) cont.disabled = !(pendingRatingSelection >= 1 && hasAgain);
    var skip = document.getElementById('printRatingSkip');
    if (skip) skip.disabled = !hasAgain;
  }

  function applyPrintFinished(opts) {
    opts = opts || {};
    var item = getItem(pendingFinishedItemId);
    if (!item) {
      dismissPrintFinishedModal();
      return;
    }
    var commentEl = document.getElementById('printRatingComment');
    var comment = commentEl ? commentEl.value.trim() : '';
    var rating = opts.skipRating ? null : (pendingRatingSelection >= 1 ? pendingRatingSelection : null);
    if (!opts.skipRating && rating == null) {
      showToast('Pick a rating or use Skip rating', { error: true });
      return;
    }
    if (pendingWouldPrintAgain !== true && pendingWouldPrintAgain !== false) {
      showToast('Choose whether you would print again', { error: true });
      return;
    }
    var timerCtx = pendingFinishTimerContext;
    var finishedAt = new Date().toISOString();
    var entry = normalizeHistory({
      printerId: (timerCtx && timerCtx.printerId) || item.printerId,
      itemId: item.id,
      itemTitle: item.title,
      startedAt: timerCtx ? timerCtx.startedAt : null,
      finishedAt: finishedAt,
      durationMinutes: timerCtx ? timerCtx.durationMinutes : item.estimatedMinutes,
      rating: rating,
      comment: comment,
      wouldPrintAgain: pendingWouldPrintAgain
    });
    state.history.unshift(entry);
    markItemDone(item, finishedAt);
    if (pendingWouldPrintAgain === true) {
      addItem(cloneItemForReprint(item));
      showToast('Added to Will print again');
    }
    dismissPrintFinishedModal();
    saveState();
    render();
    showToast('Print logged');
  }

  function skipPrintRating() {
    applyPrintFinished({ skipRating: true });
  }

  function markSliced(itemId, printerId) {
    var item = getItem(itemId);
    if (!item) return;
    item.status = 'ready';
    item.waitlistReason = '';
    if (printerId) item.printerId = printerId;
    item.updatedAt = new Date().toISOString();
    saveState();
    showToast('On deck');
  }

  function openSlicePrinterModal(itemId) {
    var item = getItem(itemId);
    if (!item) return;
    if (!state.printers.length) {
      showToast('Add a printer first', { error: true });
      setView('printers');
      openPrinterEditor(null);
      return;
    }
    pendingSliceItemId = itemId;
    var lead = document.getElementById('sliceModalLead');
    if (lead) lead.textContent = 'Which printer will “' + item.title + '” print on?';
    var list = document.getElementById('slicePrinterList');
    if (list) {
      list.innerHTML = '';
      state.printers.forEach(function (p) {
        var current = item.printerId === p.id;
        var btn = el('button', {
          type: 'button',
          class: 'slice-printer-btn' + (current ? ' current' : ''),
          onClick: function () {
            markSliced(pendingSliceItemId, p.id);
            pendingSliceItemId = null;
            closeModal('sliceModal');
            render();
          }
        });
        btn.appendChild(el('span', { text: p.name }));
        if (p.model) btn.appendChild(el('span', { class: 'slice-printer-meta', text: p.model }));
        else if (current) btn.appendChild(el('span', { class: 'slice-printer-meta', text: 'Already planned' }));
        list.appendChild(btn);
      });
    }
    openModal('sliceModal');
  }

  function startTimer(opts) {
    opts = opts || {};
    var minutes = Math.max(1, parseInt(opts.durationMinutes, 10) || 60);
    var started = new Date();
    var ends = new Date(started.getTime() + minutes * 60000);
    var timer = normalizeTimer({
      printerId: opts.printerId || null,
      itemId: opts.itemId || null,
      itemTitle: opts.itemTitle || '',
      durationMinutes: minutes,
      startedAt: started.toISOString(),
      endsAt: ends.toISOString(),
      status: 'running'
    });
    state.timers.unshift(timer);
    if (opts.itemId) {
      var item = getItem(opts.itemId);
      if (item) {
        item.printerId = opts.printerId || item.printerId;
        item.estimatedMinutes = minutes;
        item.updatedAt = new Date().toISOString();
      }
    }
    saveState();
    return timer;
  }

  function finishTimer(timerId, cancelled) {
    var timer = state.timers.find(function (t) { return t.id === timerId; });
    if (!timer) return;
    state.timers = state.timers.filter(function (t) { return t.id !== timerId; });
    saveState();
    if (!cancelled && timer.itemId) {
      var item = getItem(timer.itemId);
      if (item && item.status !== 'done') {
        openPrintFinishedModal(item, {
          printerId: timer.printerId,
          startedAt: timer.startedAt,
          durationMinutes: timer.durationMinutes
        });
        render();
        return;
      }
    }
    if (!cancelled) {
      var orphan = normalizeHistory({
        printerId: timer.printerId,
        itemId: timer.itemId,
        itemTitle: timer.itemTitle || 'Print',
        startedAt: timer.startedAt,
        finishedAt: new Date().toISOString(),
        durationMinutes: timer.durationMinutes
      });
      state.history.unshift(orphan);
      saveState();
    }
    render();
  }

  // ---- Filament color picker (HSV) ----
  function parseFilamentRgb(hex) {
    var h = normalizeFilamentHex(hex).slice(1);
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16)
    };
  }

  function rgbToFilamentHsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var max = Math.max(r, g, b);
    var min = Math.min(r, g, b);
    var d = max - min;
    var h = 0;
    var v = max;
    var s = max === 0 ? 0 : d / max;
    if (d !== 0) {
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (max === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    return { h: h * 360, s: s, v: v };
  }

  function filamentHsvToRgb(h, s, v) {
    h = ((h % 360) + 360) % 360;
    var c = v * s;
    var x = c * (1 - Math.abs((h / 60) % 2 - 1));
    var m = v - c;
    var r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else { r = c; b = x; }
    return {
      r: Math.round((r + m) * 255),
      g: Math.round((g + m) * 255),
      b: Math.round((b + m) * 255)
    };
  }

  function filamentRgbToHex(r, g, b) {
    return '#' + [r, g, b].map(function (n) {
      return n.toString(16).padStart(2, '0');
    }).join('').toUpperCase();
  }

  function filamentHsvToHex(h, s, v) {
    var rgb = filamentHsvToRgb(h, s, v);
    return filamentRgbToHex(rgb.r, rgb.g, rgb.b);
  }

  function filamentHexToHsv(hex) {
    var rgb = parseFilamentRgb(hex);
    return rgbToFilamentHsv(rgb.r, rgb.g, rgb.b);
  }

  function syncFilamentColorPickerUI() {
    var h = filamentPickerState.h;
    var s = filamentPickerState.s;
    var v = filamentPickerState.v;
    var hex = filamentHsvToHex(h, s, v);
    var sv = document.getElementById('fcpSv');
    var svThumb = document.getElementById('fcpSvThumb');
    var hueThumb = document.getElementById('fcpHueThumb');
    var brightThumb = document.getElementById('fcpBrightnessThumb');
    var bright = document.getElementById('fcpBrightness');
    var preview = document.getElementById('fcpPreview');
    var hexEl = document.getElementById('fcpHex');
    if (sv) sv.style.backgroundColor = filamentHsvToHex(h, 1, 1);
    if (svThumb) {
      svThumb.style.left = (s * 100) + '%';
      svThumb.style.top = ((1 - v) * 100) + '%';
      svThumb.style.background = hex;
    }
    if (hueThumb) hueThumb.style.left = (h / 360 * 100) + '%';
    if (brightThumb) brightThumb.style.left = (v * 100) + '%';
    if (bright) {
      bright.style.background = 'linear-gradient(to right, ' +
        filamentHsvToHex(h, s, 0) + ', ' + filamentHsvToHex(h, s, 1) + ')';
    }
    if (preview) preview.style.background = hex;
    if (hexEl) hexEl.textContent = hex;
  }

  function bindFilamentColorPickerUI() {
    if (fcpUiBound) return;
    fcpUiBound = true;

    function bindDrag(elId, onPos) {
      var node = document.getElementById(elId);
      if (!node) return;
      var dragging = false;
      function handle(e) {
        var rect = node.getBoundingClientRect();
        var pt = e.touches ? e.touches[0] : e;
        onPos((pt.clientX - rect.left) / rect.width, (pt.clientY - rect.top) / rect.height);
        syncFilamentColorPickerUI();
      }
      node.addEventListener('pointerdown', function (e) {
        dragging = true;
        node.setPointerCapture(e.pointerId);
        handle(e);
      });
      node.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        handle(e);
      });
      node.addEventListener('pointerup', function () { dragging = false; });
      node.addEventListener('pointercancel', function () { dragging = false; });
    }

    bindDrag('fcpSv', function (x, y) {
      filamentPickerState.s = Math.max(0, Math.min(1, x));
      filamentPickerState.v = Math.max(0, Math.min(1, 1 - y));
    });
    bindDrag('fcpHue', function (x) {
      filamentPickerState.h = Math.max(0, Math.min(360, x * 360));
    });
    bindDrag('fcpBrightness', function (x) {
      filamentPickerState.v = Math.max(0, Math.min(1, x));
    });

    document.getElementById('fcpClose').addEventListener('click', function () {
      closeModal('filamentColorPickerModal');
    });
    document.getElementById('fcpCancel').addEventListener('click', function () {
      closeModal('filamentColorPickerModal');
    });
    document.getElementById('fcpConfirm').addEventListener('click', function () {
      var hex = filamentHsvToHex(filamentPickerState.h, filamentPickerState.s, filamentPickerState.v);
      var cb = filamentPickerState.onConfirm;
      closeModal('filamentColorPickerModal');
      if (cb) cb(hex);
    });
  }

  function openFilamentColorPicker(opts) {
    opts = opts || {};
    bindFilamentColorPickerUI();
    var hsv = filamentHexToHsv(opts.defaultHex || '#EA580C');
    filamentPickerState.h = hsv.h;
    filamentPickerState.s = hsv.s;
    filamentPickerState.v = hsv.v;
    filamentPickerState.onConfirm = opts.onConfirm || null;
    filamentPickerState.confirmLabel = opts.confirmLabel || 'Add color';
    var title = document.getElementById('fcpTitle');
    var confirm = document.getElementById('fcpConfirm');
    if (title) title.textContent = opts.title || 'Pick color';
    if (confirm) confirm.textContent = filamentPickerState.confirmLabel;
    syncFilamentColorPickerUI();
    openModal('filamentColorPickerModal');
  }

  function filamentPencilButton(color, selected, onClick, heightPx) {
    var hex = normalizeFilamentHex(color.hex);
    var tip = filamentTipColor(hex);
    var light = isLightFilament(hex);
    var h = heightPx || 54;
    var bodyH = h - 20;
    var btn = el('button', {
      type: 'button',
      class: 'filament-pencil' + (selected ? ' selected' : ''),
      title: color.name || hex,
      'aria-label': color.name || ('Filament ' + hex),
      'aria-pressed': selected ? 'true' : 'false',
      onClick: onClick
    });
    var svgNS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 20 ' + h);
    svg.setAttribute('class', 'filament-pencil-svg');
    svg.setAttribute('aria-hidden', 'true');

    var tipEl = document.createElementNS(svgNS, 'polygon');
    tipEl.setAttribute('points', '10,1 3.5,12 16.5,12');
    tipEl.setAttribute('fill', tip);
    svg.appendChild(tipEl);

    var wood = document.createElementNS(svgNS, 'rect');
    wood.setAttribute('x', '4');
    wood.setAttribute('y', '12');
    wood.setAttribute('width', '12');
    wood.setAttribute('height', '6.5');
    wood.setAttribute('fill', '#e8d4b0');
    svg.appendChild(wood);

    var ferrule = document.createElementNS(svgNS, 'rect');
    ferrule.setAttribute('x', '3.5');
    ferrule.setAttribute('y', '18.5');
    ferrule.setAttribute('width', '13');
    ferrule.setAttribute('height', '1.5');
    ferrule.setAttribute('rx', '0.3');
    ferrule.setAttribute('fill', '#a8a8a8');
    svg.appendChild(ferrule);

    var body = document.createElementNS(svgNS, 'rect');
    body.setAttribute('x', '4');
    body.setAttribute('y', '20');
    body.setAttribute('width', '12');
    body.setAttribute('height', String(bodyH));
    body.setAttribute('rx', '1.2');
    body.setAttribute('fill', hex);
    if (light) {
      body.setAttribute('stroke', '#b0b0b0');
      body.setAttribute('stroke-width', '0.5');
    }
    svg.appendChild(body);

    var shine = document.createElementNS(svgNS, 'rect');
    shine.setAttribute('x', '5');
    shine.setAttribute('y', '22');
    shine.setAttribute('width', '1.8');
    shine.setAttribute('height', String(Math.max(bodyH - 4, 4)));
    shine.setAttribute('rx', '0.4');
    shine.setAttribute('fill', '#fff');
    shine.setAttribute('opacity', light ? '0.35' : '0.18');
    svg.appendChild(shine);

    btn.appendChild(svg);
    return btn;
  }

  function renderFilamentColorRow(container, getSelectedSet, onChanged) {
    if (!container) return;
    container.innerHTML = '';
    ensureFilamentColors();
    maybeReorderFilamentColors();

    var stagger = el('div', { class: 'filament-color-stagger' });
    var topRow = el('div', { class: 'filament-color-row filament-color-row-top' });
    var bottomRow = el('div', { class: 'filament-color-row filament-color-row-bottom' });
    var selected = getSelectedSet();

    state.filamentColors.forEach(function (color, i) {
      var isSelected = selected.has(color.id);
      var heightPx = i % 4 < 2 ? 56 : 50;
      var btn = filamentPencilButton(color, isSelected, function () {
        if (selected.has(color.id)) selected.delete(color.id);
        else selected.add(color.id);
        if (onChanged) onChanged(Array.from(selected));
        renderFilamentColorRow(container, getSelectedSet, onChanged);
      }, heightPx);
      if (i % 2 === 0) topRow.appendChild(btn);
      else bottomRow.appendChild(btn);
    });

    bottomRow.appendChild(el('button', {
      type: 'button',
      class: 'filament-pencil-manage',
      'aria-label': 'Edit filament colors',
      html: '<svg viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.12 2.12 0 013 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>',
      onClick: function () { openFilamentManager(); }
    }));

    bottomRow.appendChild(el('button', {
      type: 'button',
      class: 'filament-pencil-add',
      text: '+',
      'aria-label': 'Add filament color',
      onClick: function () {
        openFilamentColorPicker({
          title: 'Add color',
          confirmLabel: 'Add color',
          onConfirm: function (hex) {
            var id = addFilamentColor(hex);
            selected.add(id);
            if (onChanged) onChanged(Array.from(selected));
            renderFilamentColorRow(container, getSelectedSet, onChanged);
            showToast('Added filament color');
          }
        });
      }
    }));

    stagger.appendChild(topRow);
    stagger.appendChild(bottomRow);
    container.appendChild(stagger);
  }

  function renderCategoryChipRow(container, getSelection, isAdding, setAdding, onUpdate) {
    if (!container) return;
    container.innerHTML = '';
    var label = el('span', { class: 'quick-add-categories-label', text: 'Categories' });
    var scroll = el('div', { class: 'category-chip-scroll' });
    var selection = getSelection();

    if (isAdding()) {
      var input = el('input', {
        type: 'text',
        class: 'category-chip-new-input',
        placeholder: 'New…',
        autocomplete: 'off',
        'aria-label': 'New category name'
      });
      var finishAdd = function () {
        var name = input.value.trim();
        setAdding(false);
        if (name) {
          var id = addCategory(name, { silent: true, prepend: true });
          if (id) {
            selection.add(id);
            if (onUpdate) onUpdate();
            showToast('Added category: ' + name);
          }
        }
        renderCategoryChipRow(container, getSelection, isAdding, setAdding, onUpdate);
        renderCategoryFilter();
      };
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') finishAdd();
        if (e.key === 'Escape') {
          setAdding(false);
          renderCategoryChipRow(container, getSelection, isAdding, setAdding, onUpdate);
        }
      });
      input.addEventListener('blur', finishAdd);
      scroll.appendChild(input);
      setTimeout(function () { input.focus(); }, 30);
    } else {
      scroll.appendChild(el('button', {
        type: 'button',
        class: 'category-chip category-chip-add',
        text: '+',
        'aria-label': 'Add category',
        onClick: function () {
          setAdding(true);
          renderCategoryChipRow(container, getSelection, isAdding, setAdding, onUpdate);
        }
      }));
    }

    state.categories.forEach(function (cat) {
      var selected = selection.has(cat.id);
      scroll.appendChild(el('button', {
        type: 'button',
        class: 'category-chip' + (selected ? ' selected' : ''),
        text: cat.name,
        'aria-pressed': selected ? 'true' : 'false',
        onClick: function () {
          if (selection.has(cat.id)) selection.delete(cat.id);
          else selection.add(cat.id);
          if (onUpdate) onUpdate();
          renderCategoryChipRow(container, getSelection, isAdding, setAdding, onUpdate);
        }
      }));
    });

    container.appendChild(label);
    container.appendChild(scroll);
  }

  function renderPrinterChipRow(container, getSelectedId, setSelectedId, onUpdate, opts) {
    if (!container) return;
    opts = opts || {};
    container.innerHTML = '';
    var labelText = opts.label;
    if (labelText) {
      container.appendChild(el('span', { class: 'quick-add-categories-label', text: labelText }));
    }
    var scroll = el('div', { class: 'category-chip-scroll' });
    if (!state.printers.length) {
      scroll.appendChild(el('button', {
        type: 'button',
        class: 'category-chip category-chip-add',
        text: 'Add printer',
        onClick: function () {
          setView('printers');
          openPrinterEditor(null);
        }
      }));
      container.appendChild(scroll);
      return;
    }
    var selected = getSelectedId();
    state.printers.forEach(function (p) {
      var on = selected === p.id;
      scroll.appendChild(el('button', {
        type: 'button',
        class: 'category-chip' + (on ? ' selected' : ''),
        text: p.name,
        'aria-pressed': on ? 'true' : 'false',
        onClick: function () {
          setSelectedId(on ? null : p.id);
          if (onUpdate) onUpdate();
          renderPrinterChipRow(container, getSelectedId, setSelectedId, onUpdate, opts);
        }
      }));
    });
    container.appendChild(scroll);
  }

  function captureAddSelections() {
    return {
      priority: quickUi.priority || 0,
      paid: !!quickUi.paid,
      ams: !!quickUi.ams,
      plateCount: Math.max(1, quickUi.plateCount || 1),
      categoryIds: Array.from(quickUi.categories),
      filamentColorIds: Array.from(quickUi.filament),
      printerId: quickUi.printerId || null
    };
  }

  function persistLastAddSelections() {
    state.lastAddSelections = captureAddSelections();
  }

  function applyLastAddSelections() {
    var sel = state.lastAddSelections;
    if (!sel || typeof sel !== 'object') return;
    quickUi.priority = [0, 1, 2, 3].indexOf(sel.priority) >= 0 ? sel.priority : 0;
    quickUi.paid = !!sel.paid;
    quickUi.ams = !!sel.ams;
    quickUi.plateCount = Math.max(1, Math.min(99, parseInt(sel.plateCount, 10) || 1));
    var cats = Array.isArray(sel.categoryIds) ? sel.categoryIds : [];
    quickUi.categories = new Set(cats.filter(function (id) { return !!getCategory(id); }));
    var fils = Array.isArray(sel.filamentColorIds) ? sel.filamentColorIds : [];
    quickUi.filament = new Set(fils.filter(function (id) { return !!getFilamentColor(id); }));
    quickUi.printerId = sel.printerId && getPrinter(sel.printerId) ? sel.printerId : null;
  }

  function resetQuickAddSelections() {
    quickUi.priority = 0;
    quickUi.paid = false;
    quickUi.ams = false;
    quickUi.categories.clear();
    quickUi.filament.clear();
    quickUi.plateCount = 1;
    quickUi.categoryAdding = false;
    quickUi.printerId = null;
  }

  /** After a quick add when Save settings is off: clear tag chips only; keep category & other fields. */
  function resetQuickAddTagsAfterSubmit() {
    quickUi.filament.clear();
  }

  function readQuickAddFormIntoUi() {
    var paid = document.getElementById('quickPaid');
    var ams = document.getElementById('quickAms');
    if (paid) quickUi.paid = paid.checked;
    if (ams) quickUi.ams = ams.checked;
    var plate = document.getElementById('quickPlateCount');
    if (plate) quickUi.plateCount = Math.max(1, Math.min(99, parseInt(plate.value, 10) || 1));
  }

  function setKeepAddSelections(on) {
    state.keepAddSelections = !!on;
    readQuickAddFormIntoUi();
    if (state.keepAddSelections) persistLastAddSelections();
    saveState();
    syncKeepAddSelectionUi();
  }

  function syncKeepAddSelectionUi() {
    var addBox = document.getElementById('keepAddSelections');
    var setBox = document.getElementById('keepAddSelectionsSetting');
    if (addBox) addBox.checked = !!state.keepAddSelections;
    if (setBox) setBox.checked = !!state.keepAddSelections;
  }

  function syncQuickAddForm() {
    document.querySelectorAll('#quickPriority .quick-prio-btn').forEach(function (b) {
      var on = parseInt(b.dataset.prio, 10) === (quickUi.priority || 0);
      b.classList.toggle('selected', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var paid = document.getElementById('quickPaid');
    var ams = document.getElementById('quickAms');
    if (paid) paid.checked = !!quickUi.paid;
    if (ams) ams.checked = !!quickUi.ams;
    var plateInput = document.getElementById('quickPlateCount');
    if (plateInput) plateInput.value = String(quickUi.plateCount || 1);
    syncKeepAddSelectionUi();
  }

  function persistQuickAddIfKeeping() {
    if (!state.keepAddSelections) return;
    persistLastAddSelections();
    saveState();
  }

  function renderQuickAddControls() {
    renderCategoryChipRow(
      document.getElementById('quickCategories'),
      function () { return quickUi.categories; },
      function () { return quickUi.categoryAdding; },
      function (v) { quickUi.categoryAdding = v; },
      persistQuickAddIfKeeping
    );
    renderFilamentColorRow(
      document.getElementById('quickFilamentColors'),
      function () { return quickUi.filament; },
      persistQuickAddIfKeeping
    );
    renderPrinterChipRow(
      document.getElementById('quickPrinters'),
      function () { return quickUi.printerId; },
      function (id) { quickUi.printerId = id || null; },
      persistQuickAddIfKeeping,
      { label: 'Print on' }
    );
    syncQuickAddForm();
  }

  function appendItemMarks(parent, item) {
    var hasColors = Array.isArray(item.filamentColorIds) && item.filamentColorIds.length;
    if (!item.paid && !item.ams && !hasColors) return;
    var marks = el('span', { class: 'item-row-marks' });
    if (item.paid) {
      marks.appendChild(el('span', { class: 'item-paid-mark', text: '$', title: 'Paid model' }));
    }
    if (item.ams || hasColors) {
      var printer = el('span', { class: 'item-printer-mark' });
      if (item.ams) {
        var badge = el('span', { class: 'ams-badge inline-badge' });
        badge.appendChild(el('span', { class: 'ams-badge-text', text: 'AMS' }));
        printer.appendChild(badge);
      }
      if (hasColors) {
        var quads = el('span', { class: 'item-filament-quads', 'aria-label': 'Filament colors' });
        item.filamentColorIds.forEach(function (id) {
          var color = getFilamentColor(id);
          if (!color) return;
          var quad = el('span', { class: 'item-filament-quad', title: color.name || color.hex });
          quad.style.background = color.hex;
          quads.appendChild(quad);
        });
        if (quads.childNodes.length) printer.appendChild(quads);
      }
      if (printer.childNodes.length) marks.appendChild(printer);
    }
    if (marks.childNodes.length) parent.appendChild(marks);
  }

  function priorityClass(p) {
    return p === 3 ? 'p3' : p === 2 ? 'p2' : p === 1 ? 'p1' : 'p0';
  }

  function itemRowPriorityClass(priority) {
    if (priority === 3) return ' prio-3';
    if (priority === 2) return ' prio-2';
    if (priority === 1) return ' prio-1';
    return '';
  }

  function plateProgressText(item) {
    var total = Math.max(item.plateCount || 1, (item.plates || []).length || 1);
    var done = (item.plates || []).filter(function (p) { return p.done; }).length;
    if (!(item.plates || []).length) return total + ' plate' + (total === 1 ? '' : 's');
    return done + '/' + total + ' plates';
  }

  function checkmarkSvg() {
    var svgNS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    var path = document.createElementNS(svgNS, 'path');
    path.setAttribute('d', 'M5 12l5 5L20 7');
    svg.appendChild(path);
    return svg;
  }

  function itemReorderGroupKey(item) {
    if (!item) return '';
    if (itemHasRunningTimer(item.id)) return 'printing';
    return item.status;
  }

  function itemsShareReorderGroup(a, b) {
    return itemReorderGroupKey(a) === itemReorderGroupKey(b);
  }

  function getAllOpenItemsSorted() {
    return sortItemsForView(state.items.filter(function (t) { return t.status !== 'done'; }));
  }

  function getViewOpenItems() {
    return getAllOpenItemsSorted().filter(itemMatchesFilters);
  }

  function reorderOpenItem(draggedId, targetId) {
    if (!draggedId || !targetId || draggedId === targetId) return false;
    var dragged = getItem(draggedId);
    var target = getItem(targetId);
    if (!dragged || !target || !itemsShareReorderGroup(dragged, target)) return false;
    var allOpen = getAllOpenItemsSorted();
    var viewOpen = allOpen.filter(itemMatchesFilters);
    var from = viewOpen.findIndex(function (t) { return t.id === draggedId; });
    var to = viewOpen.findIndex(function (t) { return t.id === targetId; });
    if (from < 0 || to < 0) return false;
    var moved = viewOpen.splice(from, 1)[0];
    viewOpen.splice(to, 0, moved);
    var slots = [];
    allOpen.forEach(function (t, idx) {
      if (itemMatchesFilters(t)) slots.push(idx);
    });
    slots.forEach(function (slotIdx, i) {
      allOpen[slotIdx] = viewOpen[i];
    });
    allOpen.forEach(function (t, i) { t.sortOrder = i; });
    state.itemSort = 'custom';
    saveState();
    return true;
  }

  function attachItemListDragReorder(listEl) {
    if (!listEl || listEl.dataset.dragBound === '1') return;
    listEl.dataset.dragBound = '1';
    var pressTimer = null;
    var dragId = null;
    var dragEl = null;
    var activePointerId = null;

    function clearPress() {
      if (pressTimer) clearTimeout(pressTimer);
      pressTimer = null;
    }

    function resetDrag() {
      clearPress();
      if (dragEl) dragEl.classList.remove('item-lifted');
      listEl.querySelectorAll('.item-drag-over').forEach(function (n) {
        n.classList.remove('item-drag-over');
      });
      dragId = null;
      dragEl = null;
      activePointerId = null;
    }

    listEl.addEventListener('pointerdown', function (e) {
      if (dragId) return;
      var row = e.target.closest('.item');
      if (!row || !listEl.contains(row)) return;
      if (e.target.closest('.item-check, .item-action-btn, .item-edit-btn, .pill.link, a, button')) return;
      if (!e.target.closest('.item-drag-handle, .item-body')) return;
      var item = getItem(row.dataset.id);
      if (!item || item.status === 'done') return;
      clearPress();
      activePointerId = e.pointerId;
      pressTimer = setTimeout(function () {
        pressTimer = null;
        dragId = row.dataset.id;
        dragEl = row;
        row.classList.add('item-lifted');
        try { row.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      }, 380);
    });

    listEl.addEventListener('pointermove', function (e) {
      if (pressTimer && e.pointerId === activePointerId) clearPress();
      if (!dragId) return;
      var hit = document.elementFromPoint(e.clientX, e.clientY);
      var row = hit && hit.closest ? hit.closest('.item') : null;
      listEl.querySelectorAll('.item-drag-over').forEach(function (n) {
        n.classList.remove('item-drag-over');
      });
      if (row && listEl.contains(row) && itemsShareReorderGroup(getItem(dragId), getItem(row.dataset.id))) {
        row.classList.add('item-drag-over');
      }
    });

    function endDrag(e) {
      if (!dragId) {
        clearPress();
        return;
      }
      var hit = document.elementFromPoint(e.clientX, e.clientY);
      var row = hit && hit.closest ? hit.closest('.item') : null;
      var targetId = row && listEl.contains(row) ? row.dataset.id : null;
      var fromId = dragId;
      resetDrag();
      if (targetId && reorderOpenItem(fromId, targetId)) {
        render();
      }
    }

    listEl.addEventListener('pointerup', endDrag);
    listEl.addEventListener('pointercancel', resetDrag);
  }

  function appendItemList(parent, items) {
    var list = el('div', { class: 'item-list' });
    items.forEach(function (t) { list.appendChild(renderItemRow(t)); });
    parent.appendChild(list);
    if (items.length > 1) attachItemListDragReorder(list);
    return list;
  }

  function renderItemRow(item) {
    var runningTimer = getRunningTimer(item.id);
    var isPrinting = !!runningTimer;
    var row = el('div', {
      class: 'item item-compact' +
        (item.status === 'done' ? ' done' : '') +
        itemRowPriorityClass(item.priority) +
        (isPrinting ? ' status-printing' : '') +
        (item.status === 'ready' && !isPrinting ? ' status-ready' : '') +
        (item.status === 'waitlisted' ? ' status-waitlisted' : '') +
        (item.status === 'again' ? ' status-again' : ''),
      dataset: { id: item.id }
    });

    if (item.status !== 'done') {
      var handle = el('div', {
        class: 'item-drag-handle',
        'aria-label': 'Hold and drag to reorder',
        html: '<svg viewBox="0 0 24 24"><path d="M9 6h12M9 12h12M9 18h12M3 6h.01M3 12h.01M3 18h.01"/></svg>'
      });
      row.appendChild(handle);
    }

    var check = el('div', {
      class: 'item-check ' + priorityClass(item.priority) + (item.status === 'done' ? ' checked' : ''),
      onClick: function (e) {
        e.stopPropagation();
        toggleItemDone(item.id);
        render();
      }
    });
    check.appendChild(checkmarkSvg());
    row.appendChild(check);

    var body = el('div', {
      class: 'item-body',
      onClick: function () { openItemEditor(item.id); }
    });
    var titleRow = el('div', { class: 'item-title-row' });
    titleRow.appendChild(el('div', { class: 'item-title', text: item.title }));
    appendItemMarks(titleRow, item);
    body.appendChild(titleRow);

    var meta = el('div', { class: 'item-meta' });
    var showStatusPill = isPrinting || item.status !== 'queued';
    if (showStatusPill) {
      if (isPrinting) {
        meta.appendChild(el('span', { class: 'pill printing', text: 'Printing' }));
      } else {
        meta.appendChild(el('span', {
          class: 'pill status-' + item.status,
          text: STATUS_LABELS[item.status] || item.status
        }));
      }
    }
    meta.appendChild(el('span', { class: 'pill', text: plateProgressText(item) }));
    if (item.printerId) {
      var pr = getPrinter(item.printerId);
      if (pr) meta.appendChild(el('span', { class: 'pill printer', text: pr.name }));
    }
    (item.categoryIds || []).forEach(function (id) {
      var cat = getCategory(id);
      if (cat) meta.appendChild(el('span', { class: 'pill category', text: cat.name }));
    });
    if (item.link && isValidLink(item.link)) {
      meta.appendChild(el('a', {
        class: 'pill link',
        text: '🔗 ' + linkLabel(item.link),
        href: item.link,
        target: '_blank',
        rel: 'noopener noreferrer',
        onClick: function (e) { e.stopPropagation(); }
      }));
    }
    body.appendChild(meta);

    if (item.status === 'waitlisted' && item.waitlistReason) {
      body.appendChild(el('div', { class: 'item-wait-reason', text: item.waitlistReason }));
    }

    if (isPrinting) {
      var stats = timerProgress(runningTimer);
      var progressWrap = el('div', { class: 'item-print-progress' });
      var progressTop = el('div', { class: 'item-print-progress-top' });
      progressTop.appendChild(el('span', { class: 'item-print-label', text: 'Time left' }));
      progressTop.appendChild(el('span', {
        class: 'item-print-time' + (stats.remaining < 0 ? ' overdue' : ''),
        text: stats.remaining < 0 ? '+' + formatDuration(-stats.remaining) : formatDuration(stats.remaining)
      }));
      progressWrap.appendChild(progressTop);
      var bar = el('div', { class: 'timer-bar' });
      bar.appendChild(el('span', { style: 'width:' + (stats.progress * 100) + '%' }));
      progressWrap.appendChild(bar);
      body.appendChild(progressWrap);
      var printActions = el('div', { class: 'item-actions' });
      printActions.appendChild(el('button', {
        type: 'button',
        class: 'item-action-btn primary',
        text: 'Done',
        onClick: function (e) {
          e.stopPropagation();
          finishTimer(runningTimer.id, false);
        }
      }));
      printActions.appendChild(el('button', {
        type: 'button',
        class: 'item-action-btn',
        text: 'Cancel',
        onClick: function (e) {
          e.stopPropagation();
          finishTimer(runningTimer.id, true);
          render();
        }
      }));
      body.appendChild(printActions);
    } else if (item.status !== 'done' && item.status !== 'ready') {
      var actions = el('div', { class: 'item-actions' });
      actions.appendChild(el('button', {
        type: 'button',
        class: 'item-action-btn',
        text: 'Sliced',
        onClick: function (e) {
          e.stopPropagation();
          openSlicePrinterModal(item.id);
        }
      }));
      if (item.status !== 'waitlisted' && item.status !== 'again') {
        actions.appendChild(el('button', {
          type: 'button',
          class: 'item-action-btn',
          text: 'Waitlist',
          onClick: function (e) {
            e.stopPropagation();
            openItemEditor(item.id, { focusWaitlist: true });
          }
        }));
      }
      body.appendChild(actions);
    } else if (item.status === 'ready') {
      var readyActions = el('div', { class: 'item-actions' });
      readyActions.appendChild(el('button', {
        type: 'button',
        class: 'item-action-btn primary',
        text: 'Start print',
        onClick: function (e) {
          e.stopPropagation();
          openStartPrintModal(item.id);
        }
      }));
      body.appendChild(readyActions);
    }

    row.appendChild(body);
    row.appendChild(el('button', {
      type: 'button',
      class: 'item-edit-btn',
      'aria-label': 'Edit',
      html: '<svg viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.12 2.12 0 013 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>',
      onClick: function (e) {
        e.stopPropagation();
        openItemEditor(item.id);
      }
    }));
    return row;
  }

  function itemMatchesFilters(item) {
    if (state.statusFilter === 'all') {
      if (item.status === 'done') return false;
    } else if (state.statusFilter === 'printing') {
      if (!itemHasRunningTimer(item.id)) return false;
    } else if (state.statusFilter === 'ready') {
      if (item.status !== 'ready' || itemHasRunningTimer(item.id)) return false;
    } else if (item.status !== state.statusFilter) {
      return false;
    }
    if (state.categoryFilter !== 'all') {
      if (!(item.categoryIds || []).includes(state.categoryFilter)) return false;
    }
    return true;
  }

  function renderCategoryFilter() {
    var row = document.getElementById('categoryFilterRow');
    var select = document.getElementById('categoryFilter');
    if (!row || !select) return;
    row.hidden = !state.categories.length;
    if (!state.categories.length) {
      state.categoryFilter = 'all';
      return;
    }
    select.innerHTML = '';
    var all = el('option', { value: 'all', text: 'All categories' });
    if (state.categoryFilter === 'all') all.selected = true;
    select.appendChild(all);
    state.categories.forEach(function (cat) {
      var opt = el('option', { value: cat.id, text: cat.name });
      if (state.categoryFilter === cat.id) opt.selected = true;
      select.appendChild(opt);
    });
  }

  function renderQueue() {
    var container = document.getElementById('queueList');
    if (!container) return;
    container.innerHTML = '';
    renderCategoryFilter();
    var statusFilter = document.getElementById('statusFilter');
    if (statusFilter) statusFilter.value = state.statusFilter;

    var sortSelect = document.getElementById('itemSort');
    if (sortSelect) sortSelect.value = normalizeItemSort(state.itemSort);

    var filtered = state.items.filter(itemMatchesFilters);
    var open = sortItemsForView(filtered.filter(function (t) { return t.status !== 'done'; }));
    var done = state.statusFilter === 'done'
      ? sortItemsForView(state.items.filter(function (t) {
        return t.status === 'done' && (state.categoryFilter === 'all' || (t.categoryIds || []).includes(state.categoryFilter));
      }))
      : sortItemsForView(state.items.filter(function (t) { return t.status === 'done'; }));

    if (!open.length && state.statusFilter !== 'done') {
      container.appendChild(el('div', {
        class: 'empty-state',
        html: '<p>Nothing in the queue yet.<br />Add a model above — high priority jumps to the top.</p>'
      }));
    } else if (open.length && state.statusFilter === 'all') {
      var printing = open.filter(function (t) { return itemHasRunningTimer(t.id); });
      if (printing.length) {
        container.appendChild(el('div', { class: 'queue-group-label', text: 'Printing' }));
        appendItemList(container, printing);
      }
      OPEN_STATUS_ORDER.forEach(function (status) {
        var group = open.filter(function (t) {
          return t.status === status && !itemHasRunningTimer(t.id);
        });
        if (!group.length) return;
        container.appendChild(el('div', { class: 'queue-group-label', text: STATUS_LABELS[status] }));
        appendItemList(container, group);
      });
    } else if (open.length) {
      appendItemList(container, open);
    }

    if (state.statusFilter === 'all' && done.length) {
      var summary = el('button', {
        class: 'completed-summary',
        type: 'button',
        onClick: function () {
          doneExpanded = !doneExpanded;
          renderQueue();
        }
      });
      summary.appendChild(el('span', { text: 'Done' }));
      summary.appendChild(el('span', { class: 'count', text: String(done.length) }));
      container.appendChild(summary);
      if (doneExpanded) {
        appendItemList(container, done);
      }
    } else if (state.statusFilter === 'done') {
      if (!done.length) {
        container.appendChild(el('div', {
          class: 'empty-state',
          html: '<p>No completed prints yet.</p>'
        }));
      } else {
        appendItemList(container, done);
      }
    }
  }

  function formatDuration(ms) {
    var totalSec = Math.max(0, Math.floor(ms / 1000));
    var h = Math.floor(totalSec / 3600);
    var m = Math.floor((totalSec % 3600) / 60);
    var s = totalSec % 60;
    if (h > 0) return h + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    return m + ':' + String(s).padStart(2, '0');
  }

  function formatWhen(iso) {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleString(undefined, {
        month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
      });
    } catch (e) {
      return iso;
    }
  }

  function renderPrinters() {
    var list = document.getElementById('printerList');
    var empty = document.getElementById('printerEmpty');
    if (!list) return;
    list.innerHTML = '';
    if (!state.printers.length) {
      if (empty) empty.hidden = false;
    } else {
      if (empty) empty.hidden = true;
      state.printers.forEach(function (printer) {
        var row = el('div', { class: 'printer-row' });
        row.appendChild(el('div', {
          class: 'printer-icon',
          html: '<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="4" rx="1"/><path d="M6 7v12M18 7v12M8 19h8M10 11h4"/></svg>'
        }));
        var info = el('div', { class: 'printer-info' });
        info.appendChild(el('div', { class: 'printer-name', text: printer.name }));
        var metaBits = [];
        if (printer.model) metaBits.push(printer.model);
        var active = state.timers.filter(function (t) {
          return t.status === 'running' && t.printerId === printer.id;
        }).length;
        if (active) metaBits.push(active + ' timer' + (active === 1 ? '' : 's'));
        var printed = state.history.filter(function (h) { return h.printerId === printer.id; }).length;
        if (printed) metaBits.push(printed + ' finished');
        if (printer.notes) metaBits.push(printer.notes);
        info.appendChild(el('div', {
          class: 'printer-meta',
          text: metaBits.join(' · ') || 'Tap to edit'
        }));
        row.appendChild(info);
        var actions = el('div', { class: 'printer-actions' });
        actions.appendChild(el('button', {
          type: 'button',
          class: 'btn',
          style: 'padding:6px 10px;min-height:32px;font-size:0.78rem',
          text: 'Edit',
          onClick: function () { openPrinterEditor(printer.id); }
        }));
        actions.appendChild(el('button', {
          type: 'button',
          class: 'btn btn-primary',
          style: 'padding:6px 10px;min-height:32px;font-size:0.78rem',
          text: 'Timer',
          onClick: function () { openPrinterEditor(printer.id, { focusTimer: true }); }
        }));
        row.appendChild(actions);
        list.appendChild(row);
      });
    }

    var timerList = document.getElementById('timerList');
    var timerEmpty = document.getElementById('timerEmpty');
    if (timerList) {
      timerList.innerHTML = '';
      var running = state.timers.filter(function (t) { return t.status === 'running'; });
      if (!running.length) {
        if (timerEmpty) timerEmpty.hidden = false;
      } else {
        if (timerEmpty) timerEmpty.hidden = true;
        running.forEach(function (timer) {
          var ends = new Date(timer.endsAt).getTime();
          var starts = new Date(timer.startedAt).getTime();
          var now = Date.now();
          var remaining = ends - now;
          var total = Math.max(ends - starts, 1);
          var progress = Math.max(0, Math.min(1, 1 - remaining / total));
          var printer = getPrinter(timer.printerId);
          var row = el('div', { class: 'timer-row' });
          var info = el('div', { class: 'printer-info' });
          info.appendChild(el('div', {
            class: 'printer-name',
            text: timer.itemTitle || 'Manual timer'
          }));
          info.appendChild(el('div', {
            class: 'printer-meta',
            text: (printer ? printer.name : 'No printer') + ' · ' + timer.durationMinutes + ' min'
          }));
          var bar = el('div', { class: 'timer-bar' });
          bar.appendChild(el('span', { style: 'width:' + (progress * 100) + '%' }));
          info.appendChild(bar);
          row.appendChild(info);
          var side = el('div', { style: 'text-align:right;flex-shrink:0' });
          side.appendChild(el('div', {
            class: 'timer-countdown' + (remaining < 0 ? ' overdue' : ''),
            text: remaining < 0 ? '+' + formatDuration(-remaining) : formatDuration(remaining)
          }));
          side.appendChild(el('button', {
            type: 'button',
            class: 'btn',
            style: 'padding:4px 8px;min-height:28px;font-size:0.72rem;margin-top:6px',
            text: 'Done',
            onClick: function () {
              finishTimer(timer.id, false);
            }
          }));
          side.appendChild(el('button', {
            type: 'button',
            class: 'btn',
            style: 'padding:4px 8px;min-height:28px;font-size:0.72rem;margin-top:4px',
            text: 'Cancel',
            onClick: function () {
              finishTimer(timer.id, true);
              render();
            }
          }));
          row.appendChild(side);
          timerList.appendChild(row);
        });
      }
    }

    var historyList = document.getElementById('historyList');
    var historyEmpty = document.getElementById('historyEmpty');
    if (historyList) {
      historyList.innerHTML = '';
      if (!state.history.length) {
        if (historyEmpty) historyEmpty.hidden = false;
      } else {
        if (historyEmpty) historyEmpty.hidden = true;
        var historySort = document.getElementById('historySort');
        if (historySort) historySort.value = normalizeHistorySort(state.historySort);
        sortHistoryForView(state.history).slice(0, 40).forEach(function (h) {
          var printer = getPrinter(h.printerId);
          var row = el('div', { class: 'history-row' });
          var info = el('div', { class: 'printer-info' });
          info.appendChild(el('div', { class: 'printer-name', text: h.itemTitle || 'Print' }));
          var stars = formatStarRating(h.rating);
          var metaBits = [
            printer ? printer.name : 'Unknown printer',
            h.durationMinutes != null ? h.durationMinutes + ' min' : null,
            stars || null,
            h.wouldPrintAgain === true ? 'Print again' : (h.wouldPrintAgain === false ? 'No reprint' : null),
            formatWhen(h.finishedAt)
          ].filter(Boolean);
          info.appendChild(el('div', { class: 'printer-meta', text: metaBits.join(' · ') }));
          if (h.comment) {
            info.appendChild(el('div', { class: 'history-comment', text: h.comment }));
          }
          row.appendChild(info);
          historyList.appendChild(row);
        });
      }
    }
  }

  var optimalState = { status: 'loading', data: null, folders: {} };
  var SHEET_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var FILE_ICONS = {
    folder: '<svg viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
    doc: '<svg viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></svg>',
    file: '<svg viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg>',
    go: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>'
  };

  function formatSheetDate(iso) {
    var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!match) return (iso || '').trim();
    var month = SHEET_MONTHS[parseInt(match[2], 10) - 1];
    if (!month) return iso;
    return month + ' ' + parseInt(match[3], 10) + ', ' + match[1];
  }

  function testStatus(row) {
    var explicit = ((row && row.status) || '').trim();
    if (explicit === 'optimal' || explicit === 'earlier' || explicit === 'pending') return explicit;
    if (!(((row && row.optimalResult) || '').trim())) return 'pending';
    if (/\(earlier\)/i.test((row && row.version) || '')) return 'earlier';
    return 'optimal';
  }

  function cellText(value) {
    return value == null ? '' : String(value).trim();
  }

  // Cards show the text before the first " (" of a cell. The full cell stays in Details.
  function splitLead(value) {
    var text = cellText(value);
    var at = text.indexOf(' (');
    if (at <= 0) return { lead: text, rest: '' };
    return { lead: text.slice(0, at), rest: text.slice(at + 1) };
  }

  function unwrapParens(text) {
    var match = /^\(([^()]*)\)$/.exec(text || '');
    return match ? match[1] : (text || '');
  }

  function firstSentence(value) {
    var text = cellText(value);
    var match = /^.*?[.!?](?=\s|$)/.exec(text);
    return match ? match[0] : text;
  }

  function fileKind(url) {
    if (/\/folders\//.test(url)) return 'folder';
    if (/docs\.google\.com\/(document|spreadsheets)/.test(url)) return 'doc';
    return 'file';
  }

  // The Test files cell is "Label: URL | Label: URL". A part with no URL is a folder name,
  // which test-folders.json maps to its Drive link.
  function parseFileLinks(cell, data) {
    var folders = optimalState.folders || {};
    var links = [];
    cellText(cell).split(/\s+\|\s+/).forEach(function (part) {
      var segment = part.trim();
      if (!segment) return;
      var match = /https?:\/\/\S+/.exec(segment);
      if (match) {
        var url = match[0].replace(/[.,;]+$/, '');
        var named = splitLead(segment.slice(0, match.index).replace(/[:\s]+$/, ''));
        links.push({
          label: named.lead || linkLabel(url),
          hint: unwrapParens(named.rest),
          url: url
        });
        return;
      }
      var known = folders[segment];
      var folderUrl = known && (typeof known === 'string' ? known : known.url);
      if (folderUrl) {
        links.push({ label: segment, hint: '', url: folderUrl });
      } else if (data && data.testsFolderUrl) {
        links.push({ label: segment, hint: 'Opens the main Tests folder', url: data.testsFolderUrl });
      } else {
        links.push({ label: segment, hint: '', url: '' });
      }
    });
    return links;
  }

  function fileLinkRow(link) {
    var kind = link.url ? fileKind(link.url) : 'folder';
    var icon = el('span', { class: 'opt-file-icon', html: FILE_ICONS[kind], 'aria-hidden': 'true' });
    var text = el('span', { class: 'opt-file-text' }, [
      el('span', { class: 'opt-file-label', text: link.label }),
      link.hint ? el('span', { class: 'opt-file-hint', text: link.hint }) : null
    ]);
    if (!link.url) return el('div', { class: 'opt-file' }, [icon, text]);
    return el('a', {
      class: 'opt-file',
      href: link.url,
      target: '_blank',
      rel: 'noopener noreferrer'
    }, [icon, text, el('span', { class: 'opt-file-go', html: FILE_ICONS.go, 'aria-hidden': 'true' })]);
  }

  function fileLinkList(row, data) {
    var links = parseFileLinks(row.testFiles, data);
    if (!links.length) return null;
    return el('div', { class: 'opt-files' }, links.map(fileLinkRow));
  }

  function headerLinks(data) {
    var links = [];
    if (data.testsFolderUrl) {
      links.push(el('a', {
        class: 'opt-link',
        href: data.testsFolderUrl,
        target: '_blank',
        rel: 'noopener noreferrer',
        text: 'All test folders'
      }));
    }
    if (data.sheetUrl) {
      links.push(el('a', {
        class: 'opt-link',
        href: data.sheetUrl,
        target: '_blank',
        rel: 'noopener noreferrer',
        text: 'Open sheet'
      }));
    }
    if (!links.length) return null;
    return el('div', { class: 'opt-links' }, links);
  }

  function detailRow(label, value) {
    var text = cellText(value);
    if (!text) return null;
    return el('p', { class: 'opt-detail' }, [
      el('span', { class: 'opt-detail-label', text: label }),
      el('span', { class: 'opt-detail-value', text: text })
    ]);
  }

  function detailsBlock(row, data, earlierMatches) {
    var lines = [];
    function add(label, value) {
      var line = detailRow(label, value);
      if (line) lines.push(line);
    }
    if (splitLead(row.version).rest) add('Version', row.version);
    add('Result', row.result);
    add('Filament', row.filament);
    add('Nozzle', row.nozzle);
    add('Layer height', row.layerHeight);
    add('Key settings', row.keySettings);
    add('Note', row.notes);
    (earlierMatches || []).forEach(function (earlier) {
      add('Earlier result', earlier.result);
      add('Earlier note', earlier.notes);
    });
    if (!lines.length) return null;
    var details = el('details', { class: 'opt-details' });
    details.appendChild(el('summary', { class: 'opt-details-summary' }, [
      el('span', { text: 'Details' }),
      el('span', { class: 'opt-details-chevron', html: FILE_ICONS.go, 'aria-hidden': 'true' })
    ]));
    var body = el('div', { class: 'opt-details-body' }, lines);
    if (data.sheetUrl) {
      body.appendChild(el('a', {
        class: 'opt-sheet-link',
        href: data.sheetUrl,
        target: '_blank',
        rel: 'noopener noreferrer',
        text: 'Open in sheet'
      }));
    }
    details.appendChild(body);
    return details;
  }

  function sameTest(a, b) {
    return (a.test || '') === (b.test || '') && (a.printer || '') === (b.printer || '');
  }

  function metaLine(row, opts) {
    opts = opts || {};
    var bits = [];
    var printer = cellText(row.printer);
    var version = splitLead(row.version).lead;
    if (printer) bits.push(printer);
    else if (opts.showMissing) bits.push('Printer not recorded');
    if (version) bits.push(version);
    if (cellText(row.date)) bits.push(formatSheetDate(row.date));
    if (!bits.length) return null;
    return el('p', { class: 'opt-meta', text: bits.join(' · ') });
  }

  function optimalCard(row, data, earlierMatches) {
    var optimal = splitLead(row.optimalResult);
    var card = el('article', { class: 'opt-card' });
    card.appendChild(el('div', {
      class: optimal.lead.length > 22 ? 'opt-result opt-result-long' : 'opt-result',
      text: optimal.lead || 'not set yet'
    }));
    var qualifier = unwrapParens(optimal.rest);
    if (qualifier) card.appendChild(el('p', { class: 'opt-qualifier', text: qualifier }));
    card.appendChild(el('h3', { class: 'opt-title', text: row.test || 'Test' }));
    var meta = metaLine(row, { showMissing: true });
    if (meta) card.appendChild(meta);
    earlierMatches.forEach(function (earlier) {
      var bits = ['Earlier: ' + (cellText(earlier.optimalResult) || 'not set yet')];
      var version = splitLead(earlier.version).lead;
      if (version) bits.push(version);
      card.appendChild(el('p', { class: 'opt-earlier', text: bits.join(' · ') }));
    });
    var files = fileLinkList(row, data);
    if (files) card.appendChild(files);
    var details = detailsBlock(row, data, earlierMatches);
    if (details) card.appendChild(details);
    return card;
  }

  function pendingItem(row, data) {
    var item = el('article', { class: 'opt-pending-item' });
    item.appendChild(el('h3', { class: 'opt-pending-title', text: row.test || 'Test' }));
    var meta = metaLine(row);
    if (meta) item.appendChild(meta);
    var status = firstSentence(row.notes);
    if (status) item.appendChild(el('p', { class: 'opt-status', text: status }));
    var files = fileLinkList(row, data);
    if (files) item.appendChild(files);
    var details = detailsBlock(row, data, []);
    if (details) item.appendChild(details);
    return item;
  }

  function profileBlock(profile) {
    var box = el('div', { class: 'opt-profile' });
    box.appendChild(el('div', { class: 'opt-title', text: profile.printer || 'Printer not recorded' }));
    var filament = cellText(profile.filament);
    box.appendChild(el('p', { class: 'opt-meta', text: filament ? 'Filament: ' + filament : 'Filament: not set yet' }));
    var unset = [];
    [
      ['Nozzle temp', 'nozzleTemp'],
      ['Bed temp', 'bedTemp'],
      ['Speed', 'speed'],
      ['Cooling', 'cooling'],
      ['Retraction', 'retraction']
    ].forEach(function (pair) {
      var value = cellText(profile[pair[1]]);
      if (!value) {
        unset.push(pair[0].toLowerCase());
        return;
      }
      box.appendChild(el('div', { class: 'opt-kv' }, [
        el('span', { text: pair[0] }),
        el('span', { text: value })
      ]));
    });
    if (unset.length) {
      box.appendChild(el('p', { class: 'opt-unset', text: 'Not set yet: ' + unset.join(', ') }));
    }
    var notes = detailRow('Notes', profile.notes);
    if (notes) box.appendChild(notes);
    return box;
  }

  function sectionCard(eyebrow, title, extraClass) {
    var card = el('section', { class: extraClass ? 'section-card ' + extraClass : 'section-card' });
    card.appendChild(el('div', { class: 'section-head' }, [
      el('div', {}, [
        el('p', { class: 'eyebrow', text: eyebrow }),
        el('h2', { text: title })
      ])
    ]));
    return card;
  }

  function renderOptimal() {
    var root = document.getElementById('optimalRoot');
    if (!root) return;
    root.textContent = '';
    if (optimalState.status === 'loading') {
      root.appendChild(el('div', { class: 'empty-state' }, [el('p', { text: 'Loading test results…' })]));
      return;
    }
    if (optimalState.status !== 'ready' || !optimalState.data) {
      root.appendChild(el('div', { class: 'empty-state' }, [el('p', { text: 'Could not load test results.' })]));
      return;
    }

    var data = optimalState.data;
    var tests = Array.isArray(data.tests) ? data.tests : [];
    var optimal = [];
    var earlier = [];
    var pending = [];
    tests.forEach(function (row) {
      var status = testStatus(row);
      if (status === 'optimal') optimal.push(row);
      else if (status === 'earlier') earlier.push(row);
      else pending.push(row);
    });
    var usedEarlier = {};

    var headline = sectionCard('Test log', 'Optimal settings');
    headline.appendChild(el('p', {
      class: 'opt-sync',
      text: 'Last synced ' + (data.syncedAt ? formatSheetDate(data.syncedAt) : 'date not in the file')
    }));
    var topLinks = headerLinks(data);
    if (topLinks) headline.appendChild(topLinks);
    if (!optimal.length) {
      headline.appendChild(el('p', { class: 'opt-empty', text: 'No optimal results in this sync.' }));
    }
    optimal.forEach(function (row) {
      var matches = [];
      earlier.forEach(function (item, index) {
        if (usedEarlier[index]) return;
        if (!sameTest(row, item)) return;
        usedEarlier[index] = true;
        matches.push(item);
      });
      headline.appendChild(optimalCard(row, data, matches));
    });
    root.appendChild(headline);

    var leftover = earlier.filter(function (item, index) { return !usedEarlier[index]; });
    if (leftover.length) {
      var earlierCard = sectionCard('Superseded', 'Earlier results');
      leftover.forEach(function (row) {
        earlierCard.appendChild(optimalCard(row, data, []));
      });
      root.appendChild(earlierCard);
    }

    var pendingCard = sectionCard('No result yet', 'Pending results', 'opt-pending');
    if (!pending.length) {
      pendingCard.appendChild(el('p', { class: 'opt-empty', text: 'No pending tests in this sync.' }));
    }
    pending.forEach(function (row) {
      pendingCard.appendChild(pendingItem(row, data));
    });
    root.appendChild(pendingCard);

    var profiles = Array.isArray(data.profiles) ? data.profiles : [];
    var profileCard = sectionCard('Defaults', 'Printer profiles');
    if (!profiles.length) {
      profileCard.appendChild(el('p', { class: 'opt-empty', text: 'No printer profiles in this sync.' }));
    }
    profiles.forEach(function (profile) {
      profileCard.appendChild(profileBlock(profile));
    });
    root.appendChild(profileCard);
  }

  function loadOptimalResults() {
    var results = fetch('test-results.json', { cache: 'no-cache' }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    });
    var folders = fetch('test-folders.json', { cache: 'no-cache' })
      .then(function (res) { return res.ok ? res.json() : null; })
      .catch(function () { return null; });
    Promise.all([results, folders])
      .then(function (parts) {
        optimalState.status = 'ready';
        optimalState.data = parts[0];
        optimalState.folders = (parts[1] && parts[1].folders) || {};
        if (currentView === 'optimal') renderOptimal();
      })
      .catch(function () {
        optimalState.status = 'error';
        if (currentView === 'optimal') renderOptimal();
      });
  }

  function setView(view) {
    currentView = view;
    document.querySelectorAll('.view').forEach(function (v) {
      v.classList.toggle('active', v.getAttribute('data-view') === view);
    });
    document.querySelectorAll('.nav-btn').forEach(function (b) {
      var on = b.getAttribute('data-view') === view;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    var title = document.getElementById('headerTitle');
    var sub = document.getElementById('headerSubtitle');
    if (view === 'printers') {
      if (title) title.textContent = 'Printers';
      if (sub) sub.textContent = 'Timers & print history';
    } else if (view === 'optimal') {
      if (title) title.textContent = 'Optimal';
      if (sub) sub.textContent = 'Test results & profiles';
    } else {
      if (title) title.textContent = 'To Print';
      if (sub) sub.textContent = 'Queue, plates & filament';
    }
    render();
  }

  function render() {
    if (currentView === 'printers') renderPrinters();
    else if (currentView === 'optimal') renderOptimal();
    else {
      renderQuickAddControls();
      renderQueue();
    }
  }

  function openItemEditor(id, opts) {
    opts = opts || {};
    var item = getItem(id);
    if (!item) return;
    editingItemId = id;
    editingDraft = JSON.parse(JSON.stringify(item));
    editorCategoryAdding = false;
    document.getElementById('itemModalTitle').textContent = 'Edit item';
    document.getElementById('itemTitle').value = editingDraft.title || '';
    document.getElementById('itemLink').value = editingDraft.link || '';
    document.getElementById('itemNotes').value = editingDraft.notes || '';
    document.getElementById('itemWaitlistReason').value = editingDraft.waitlistReason || '';
    document.getElementById('itemPaid').checked = !!editingDraft.paid;
    document.getElementById('itemAms').checked = !!editingDraft.ams;
    document.getElementById('itemPlateCount').value = String(editingDraft.plateCount || 1);
    syncItemEditorPrio();
    syncItemEditorStatus();
    syncWaitlistField();
    renderEditorFilament();
    renderEditorCategories();
    renderEditorPrinters();
    renderEditorPlates();
    openModal('itemModal');
    if (opts.focusWaitlist) {
      editingDraft.status = 'waitlisted';
      syncItemEditorStatus();
      syncWaitlistField();
      setTimeout(function () {
        document.getElementById('itemWaitlistReason').focus();
      }, 50);
    }
  }

  function syncItemEditorPrio() {
    document.querySelectorAll('#itemPrioPicker .prio-btn').forEach(function (btn) {
      var on = parseInt(btn.dataset.prio, 10) === (editingDraft.priority || 0);
      btn.classList.toggle('selected', on);
    });
  }

  function syncItemEditorStatus() {
    document.querySelectorAll('#itemStatusPicker .status-btn').forEach(function (btn) {
      btn.classList.toggle('selected', btn.dataset.status === editingDraft.status);
    });
    var box = document.getElementById('itemReadyActions');
    if (box) box.hidden = editingDraft.status === 'ready' || editingDraft.status === 'done';
  }

  function syncWaitlistField() {
    var field = document.getElementById('waitlistReasonField');
    if (field) field.hidden = editingDraft.status !== 'waitlisted';
  }

  function renderEditorPrinters() {
    if (!editingDraft) return;
    renderPrinterChipRow(
      document.getElementById('itemPrinters'),
      function () { return editingDraft.printerId || null; },
      function (id) { editingDraft.printerId = id || null; },
      function () {},
      { label: '' }
    );
  }

  function renderEditorFilament() {
    if (!editingDraft.filamentColorIds) editingDraft.filamentColorIds = [];
    var selected = new Set(editingDraft.filamentColorIds);
    renderFilamentColorRow(
      document.getElementById('itemFilamentColors'),
      function () { return selected; },
      function (ids) { editingDraft.filamentColorIds = ids; }
    );
  }

  function renderEditorCategories() {
    if (!editingDraft.categoryIds) editingDraft.categoryIds = [];
    var selection = new Set(editingDraft.categoryIds);
    renderCategoryChipRow(
      document.getElementById('itemCategories'),
      function () { return selection; },
      function () { return editorCategoryAdding; },
      function (v) { editorCategoryAdding = v; },
      function () { editingDraft.categoryIds = Array.from(selection); }
    );
  }

  function renderEditorPlates() {
    var container = document.getElementById('itemPlatesList');
    if (!container || !editingDraft) return;
    container.innerHTML = '';
    (editingDraft.plates || []).forEach(function (plate, idx) {
      var row = el('div', { class: 'plate-row' });
      var top = el('div', { class: 'plate-row-top' });
      var doneBtn = el('button', {
        type: 'button',
        class: 'plate-done-check' + (plate.done ? ' on' : ''),
        'aria-label': 'Toggle plate done',
        onClick: function () {
          plate.done = !plate.done;
          renderEditorPlates();
        }
      });
      doneBtn.appendChild(checkmarkSvg());
      top.appendChild(doneBtn);
      var nameInput = el('input', {
        type: 'text',
        value: plate.name,
        placeholder: 'Plate name'
      });
      nameInput.addEventListener('input', function () {
        plate.name = nameInput.value;
      });
      top.appendChild(nameInput);
      top.appendChild(el('button', {
        type: 'button',
        class: 'plate-del',
        'aria-label': 'Remove plate',
        html: '<svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/></svg>',
        onClick: function () {
          editingDraft.plates.splice(idx, 1);
          syncPlateCountFromPlates(editingDraft);
          document.getElementById('itemPlateCount').value = String(editingDraft.plateCount);
          renderEditorPlates();
        }
      }));
      row.appendChild(top);

      var cats = el('div', { class: 'plate-cats' });
      state.categories.forEach(function (cat) {
        var on = (plate.categoryIds || []).includes(cat.id);
        cats.appendChild(el('button', {
          type: 'button',
          class: 'category-chip' + (on ? ' selected' : ''),
          text: cat.name,
          style: 'font-size:0.72rem;padding:3px 8px',
          onClick: function () {
            plate.categoryIds = plate.categoryIds || [];
            if (on) plate.categoryIds = plate.categoryIds.filter(function (id) { return id !== cat.id; });
            else plate.categoryIds.push(cat.id);
            renderEditorPlates();
          }
        }));
      });
      row.appendChild(cats);
      container.appendChild(row);
    });
  }

  function openStartPrintModal(itemId) {
    sendTargetItemId = itemId;
    var item = getItem(itemId);
    if (!item) return;
    if (!state.printers.length) {
      showToast('Add a printer first', { error: true });
      setView('printers');
      openPrinterEditor(null);
      return;
    }
    var select = document.getElementById('sendPrinterSelect');
    select.innerHTML = '';
    state.printers.forEach(function (p) {
      var opt = el('option', { value: p.id, text: p.name + (p.model ? ' (' + p.model + ')' : '') });
      if (item.printerId === p.id) opt.selected = true;
      select.appendChild(opt);
    });
    document.getElementById('sendDuration').value = item.estimatedMinutes || '';
    document.getElementById('sendModalLead').textContent = 'Begin “' + item.title + '” and start a timer.';
    openModal('sendModal');
  }

  function openPrinterEditor(id, opts) {
    opts = opts || {};
    editingPrinterId = id;
    var printer = id ? getPrinter(id) : null;
    document.getElementById('printerModalTitle').textContent = printer ? 'Edit printer' : 'Add printer';
    document.getElementById('printerName').value = printer ? printer.name : '';
    document.getElementById('printerModel').value = printer ? printer.model : '';
    document.getElementById('printerNotes').value = printer ? printer.notes : '';
    document.getElementById('printerTimerMinutes').value = '';
    document.getElementById('printerDeleteBtn').hidden = !printer;
    document.getElementById('printerTimerField').hidden = !printer;
    openModal('printerModal');
    if (opts.focusTimer) {
      setTimeout(function () {
        document.getElementById('printerTimerMinutes').focus();
      }, 50);
    }
  }

  function openFilamentManager() {
    renderFilamentManager();
    openModal('filamentModal');
  }

  function renderFilamentManager() {
    var container = document.getElementById('filamentManagerList');
    if (!container) return;
    container.innerHTML = '';
    ensureFilamentColors();
    state.filamentColors.forEach(function (color) {
      var row = el('div', { class: 'filament-manage-row' });
      var colorBtn = el('button', {
        type: 'button',
        class: 'filament-manage-color-btn',
        'aria-label': 'Change color ' + color.hex,
        onClick: function () {
          openFilamentColorPicker({
            defaultHex: color.hex,
            title: 'Edit color',
            confirmLabel: 'Save',
            onConfirm: function (hex) {
              updateFilamentColor(color.id, { hex: hex });
              renderFilamentManager();
              render();
              showToast('Color updated');
            }
          });
        }
      });
      var dot = el('span', { class: 'filament-manage-color-dot' });
      dot.style.background = color.hex;
      colorBtn.appendChild(dot);
      colorBtn.appendChild(el('span', { class: 'filament-manage-hex', text: color.hex }));
      row.appendChild(colorBtn);
      row.appendChild(el('button', {
        class: 'btn btn-danger filament-manage-delete',
        text: 'Delete',
        onClick: function () {
          if (!confirm('Delete filament color ' + color.hex + '?')) return;
          deleteFilamentColor(color.id);
          renderFilamentManager();
          render();
          showToast('Filament color deleted');
        }
      }));
      container.appendChild(row);
    });
  }

  function renderCategoriesManager() {
    var container = document.getElementById('categoriesManagerList');
    if (!container) return;
    container.innerHTML = '';
    if (!state.categories.length) {
      container.appendChild(el('p', {
        class: 'field-hint',
        text: 'No categories yet. Add some below or from the quick-add row.'
      }));
      return;
    }
    state.categories.forEach(function (cat, index) {
      var row = el('div', { class: 'list-manage-row' });
      row.appendChild(el('div', { class: 'settings-label', text: cat.name }));
      var actions = el('div', { style: 'display:flex;align-items:center;gap:8px' });
      var reorder = el('div', { class: 'list-reorder' });
      var upBtn = el('button', {
        type: 'button',
        class: 'list-reorder-btn',
        text: '▲',
        'aria-label': 'Move up',
        onClick: function () {
          moveCategory(index, -1);
          renderCategoriesManager();
          render();
        }
      });
      if (index === 0) upBtn.disabled = true;
      reorder.appendChild(upBtn);
      var downBtn = el('button', {
        type: 'button',
        class: 'list-reorder-btn',
        text: '▼',
        'aria-label': 'Move down',
        onClick: function () {
          moveCategory(index, 1);
          renderCategoriesManager();
          render();
        }
      });
      if (index >= state.categories.length - 1) downBtn.disabled = true;
      reorder.appendChild(downBtn);
      actions.appendChild(reorder);
      actions.appendChild(el('button', {
        class: 'btn btn-danger',
        style: 'padding:6px 10px;min-height:32px;font-size:0.8rem',
        text: 'Delete',
        onClick: function () {
          if (!confirm('Delete category "' + cat.name + '"?')) return;
          deleteCategory(cat.id);
          renderCategoriesManager();
          render();
        }
      }));
      row.appendChild(actions);
      container.appendChild(row);
    });
  }

  function exportBackup() {
    var payload = {
      version: SCHEMA_VERSION,
      items: state.items,
      printers: state.printers,
      timers: state.timers,
      history: state.history,
      categories: state.categories,
      filamentColors: state.filamentColors,
      filamentColorSortAt: state.filamentColorSortAt
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '3d-print-backup.json';
    a.click();
    URL.revokeObjectURL(a.href);
    showToast('Exported');
  }

  function applyImportSlice(slice, mode) {
    if (!slice || !Array.isArray(slice.items)) {
      showToast('Invalid backup', { error: true });
      return;
    }
    if (mode === 'replace') {
      state.items = slice.items.map(normalizeItem);
      state.printers = Array.isArray(slice.printers) ? slice.printers.map(normalizePrinter) : [];
      state.timers = Array.isArray(slice.timers) ? slice.timers.map(normalizeTimer) : [];
      state.history = Array.isArray(slice.history) ? slice.history.map(normalizeHistory) : [];
      state.categories = Array.isArray(slice.categories) ? slice.categories.map(normalizeCategory) : [];
      state.filamentColors = Array.isArray(slice.filamentColors)
        ? slice.filamentColors.map(normalizeFilamentColorDef)
        : [];
      if (typeof slice.itemSort === 'string') state.itemSort = normalizeItemSort(slice.itemSort);
      if (typeof slice.keepAddSelections === 'boolean') state.keepAddSelections = slice.keepAddSelections;
      if (slice.lastAddSelections && typeof slice.lastAddSelections === 'object') {
        state.lastAddSelections = slice.lastAddSelections;
      }
      if (state.keepAddSelections) applyLastAddSelections();
    } else {
      var catMap = {};
      (slice.categories || []).forEach(function (c) {
        var existing = state.categories.find(function (x) {
          return x.name.toLowerCase() === (c.name || '').toLowerCase();
        });
        if (existing) catMap[c.id] = existing.id;
        else {
          var nid = addCategory(c.name, { silent: true, deferSave: true });
          catMap[c.id] = nid;
        }
      });
      var colorMap = {};
      (slice.filamentColors || []).forEach(function (c) {
        colorMap[c.id] = addFilamentColor(c.hex, { name: c.name });
      });
      var printerMap = {};
      (slice.printers || []).forEach(function (p) {
        var existing = state.printers.find(function (x) {
          return x.name.toLowerCase() === (p.name || '').toLowerCase();
        });
        if (existing) printerMap[p.id] = existing.id;
        else {
          var np = normalizePrinter(p);
          np.id = uid('pr');
          state.printers.push(np);
          printerMap[p.id] = np.id;
        }
      });
      (slice.items || []).forEach(function (raw) {
        if (state.items.some(function (t) { return t.id === raw.id; })) return;
        var item = normalizeItem(raw);
        item.id = uid('item');
        item.categoryIds = (item.categoryIds || []).map(function (id) { return catMap[id] || id; });
        item.filamentColorIds = (item.filamentColorIds || []).map(function (id) { return colorMap[id] || id; });
        item.printerId = item.printerId ? (printerMap[item.printerId] || null) : null;
        item.plates = (item.plates || []).map(function (p) {
          return normalizePlate({
            name: p.name,
            done: p.done,
            categoryIds: (p.categoryIds || []).map(function (id) { return catMap[id] || id; }),
            filamentColorIds: (p.filamentColorIds || []).map(function (id) { return colorMap[id] || id; })
          });
        });
        state.items.push(item);
        repositionItemByPriority(item);
      });
    }
    ensureFilamentColors();
    ensureItemSortOrders();
    saveState();
    render();
    showToast(mode === 'replace' ? 'Replaced from backup' : 'Merged backup');
  }

  function isFocusBackup(obj) {
    if (!obj || typeof obj !== 'object') return false;
    if (Array.isArray(obj.items) && !Array.isArray(obj.tasks)) return false;
    return Array.isArray(obj.tasks);
  }

  function isPrinterListName(name) {
    var n = (name || '').trim().toLowerCase().replace(/\s+/g, ' ');
    if (!n) return false;
    if (n === '3d printer' || n.includes('3d printer')) return true;
    if (n.includes('3d print')) return true;
    if (n === 'printer' || n.includes('printer')) return true;
    if (n.includes('filament') || n.includes('bambu')) return true;
    return false;
  }

  function getFocusPrinterTasks(parsed) {
    var lists = Array.isArray(parsed.lists) ? parsed.lists : [];
    var printerLists = lists.filter(function (l) {
      return l.printer || isPrinterListName(l.name);
    });
    var listIds = {};
    printerLists.forEach(function (l) { listIds[l.id] = true; });
    var tasks = (parsed.tasks || []).filter(function (t) {
      if (listIds[t.listId]) return true;
      // Fallback: tasks that already look like printer items (AMS / filament)
      if (!printerLists.length) {
        return !!t.ams || (Array.isArray(t.filamentColorIds) && t.filamentColorIds.length) || !!t.filamentColorId;
      }
      return false;
    });
    return { printerLists: printerLists, tasks: tasks };
  }

  function importFocusData(parsed) {
    if (!parsed || !Array.isArray(parsed.tasks)) {
      showToast('Not a Focus export', { error: true });
      return 0;
    }
    var extracted = getFocusPrinterTasks(parsed);
    if (!extracted.printerLists.length && !extracted.tasks.length) {
      showToast('No 3D printer list found in that export', { error: true });
      return 0;
    }
    if (!extracted.tasks.length) {
      showToast('Printer list is empty in that export', { error: true });
      return 0;
    }

    var colorMap = {};
    (parsed.filamentColors || []).forEach(function (c) {
      colorMap[c.id] = addFilamentColor(c.hex, { name: c.name });
    });

    var catMap = {};
    (parsed.categories || []).forEach(function (c) {
      var existing = state.categories.find(function (x) {
        return x.name.toLowerCase() === (c.name || '').toLowerCase();
      });
      if (existing) catMap[c.id] = existing.id;
      else catMap[c.id] = addCategory(c.name, { silent: true, deferSave: true });
    });

    var added = 0;
    extracted.tasks.forEach(function (t) {
      var title = (t.title || '').trim();
      if (!title) return;
      var wantDone = !!t.completed;
      var already = state.items.some(function (x) {
        return x.title.toLowerCase() === title.toLowerCase() &&
          ((x.status === 'done') === wantDone);
      });
      if (already) return;
      addItem({
        title: title,
        notes: t.notes || '',
        link: t.link || '',
        priority: t.priority || 0,
        status: wantDone ? 'done' : 'queued',
        paid: !!t.paid,
        ams: !!t.ams,
        filamentColorIds: normalizeFilamentColorIds(t.filamentColorIds, t.filamentColorId)
          .map(function (id) { return colorMap[id] || id; }),
        categoryIds: (t.categoryIds || []).map(function (id) { return catMap[id] || id; }),
        plateCount: 1
      });
      added++;
    });
    saveState();
    render();
    return added;
  }

  function handleImportFile(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(reader.result);
        var slice = parsed;

        if (typeof AppsBackup !== 'undefined' && AppsBackup.isUnifiedBackup(parsed)) {
          var focusSlice = AppsBackup.getAppSlice(parsed, 'adhd-task-tracker');
          var printSlice = AppsBackup.getAppSlice(parsed, '3d-print');
          if (focusSlice && Array.isArray(focusSlice.tasks) && !printSlice) {
            var nUnified = importFocusData(focusSlice);
            closeModal('settingsModal');
            showToast(nUnified
              ? ('Imported ' + nUnified + ' item' + (nUnified === 1 ? '' : 's') + ' from Focus')
              : 'Nothing new to import');
            return;
          }
          slice = printSlice;
          if (!slice) {
            showToast('No 3D Print or Focus data in this backup', { error: true });
            return;
          }
        }

        if (isFocusBackup(slice)) {
          var nFocus = importFocusData(slice);
          closeModal('settingsModal');
          showToast(nFocus
            ? ('Imported ' + nFocus + ' item' + (nFocus === 1 ? '' : 's') + ' from Focus')
            : 'Nothing new to import');
          return;
        }

        if (!slice || !Array.isArray(slice.items)) {
          showToast('Invalid backup file', { error: true });
          return;
        }
        pendingImport = slice;
        document.getElementById('importSummary').textContent =
          (slice.items.length || 0) + ' items, ' +
          ((slice.printers || []).length) + ' printers, ' +
          ((slice.history || []).length) + ' history entries';
        openModal('importModal');
      } catch (e) {
        showToast('Could not read file', { error: true });
      }
    };
    reader.readAsText(file);
  }

  function handleFocusExportFile(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(reader.result);
        if (typeof AppsBackup !== 'undefined' && AppsBackup.isUnifiedBackup(parsed)) {
          parsed = AppsBackup.getAppSlice(parsed, 'adhd-task-tracker');
          if (!parsed) {
            showToast('No Focus data in this file', { error: true });
            return;
          }
        }
        if (!isFocusBackup(parsed)) {
          showToast('Pick a Focus export JSON', { error: true });
          return;
        }
        var added = importFocusData(parsed);
        closeModal('settingsModal');
        showToast(added
          ? ('Imported ' + added + ' item' + (added === 1 ? '' : 's') + ' from Focus')
          : 'Nothing new to import');
      } catch (e) {
        console.error(e);
        showToast('Could not read Focus export', { error: true });
      }
    };
    reader.readAsText(file);
  }

  function wireQuickAdd() {
    var prioBtns = document.querySelectorAll('#quickPriority .quick-prio-btn');
    prioBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var p = parseInt(btn.dataset.prio, 10);
        if (btn.classList.contains('selected')) {
          quickUi.priority = 0;
        } else {
          quickUi.priority = p;
        }
        syncQuickAddForm();
        if (state.keepAddSelections) {
          persistLastAddSelections();
          saveState();
        }
      });
    });

    function bumpPlates(delta) {
      quickUi.plateCount = Math.max(1, Math.min(99, (quickUi.plateCount || 1) + delta));
      document.getElementById('quickPlateCount').value = String(quickUi.plateCount);
      if (state.keepAddSelections) {
        persistLastAddSelections();
        saveState();
      }
    }
    document.getElementById('quickPlateMinus').addEventListener('click', function () { bumpPlates(-1); });
    document.getElementById('quickPlatePlus').addEventListener('click', function () { bumpPlates(1); });
    document.getElementById('quickPlateCount').addEventListener('change', function () {
      quickUi.plateCount = Math.max(1, Math.min(99, parseInt(this.value, 10) || 1));
      this.value = String(quickUi.plateCount);
      if (state.keepAddSelections) {
        persistLastAddSelections();
        saveState();
      }
    });
    document.getElementById('quickPaid').addEventListener('change', function () {
      quickUi.paid = this.checked;
      if (state.keepAddSelections) {
        persistLastAddSelections();
        saveState();
      }
    });
    document.getElementById('quickAms').addEventListener('change', function () {
      quickUi.ams = this.checked;
      if (state.keepAddSelections) {
        persistLastAddSelections();
        saveState();
      }
    });
    document.getElementById('keepAddSelections').addEventListener('change', function () {
      setKeepAddSelections(this.checked);
    });

    function submit() {
      var titleInput = document.getElementById('quickTitle');
      var linkInput = document.getElementById('quickLink');
      var title = titleInput.value.trim();
      if (!title) return;
      var link = normalizeLink(linkInput.value.trim());
      if (link && !isValidLink(link)) {
        showToast('Link must be a valid http(s) URL', { error: true });
        return;
      }
      readQuickAddFormIntoUi();
      var filamentColorIds = Array.from(quickUi.filament);
      var categoryIds = Array.from(quickUi.categories);
      var plateCount = quickUi.plateCount || 1;
      var prio = quickUi.priority || 0;
      addItem({
        title: title,
        link: link,
        priority: prio,
        status: 'queued',
        paid: !!quickUi.paid,
        ams: !!quickUi.ams,
        filamentColorIds: filamentColorIds,
        categoryIds: categoryIds,
        plateCount: plateCount,
        plates: makePlates(plateCount, categoryIds),
        printerId: quickUi.printerId || null
      });
      filamentColorIds.forEach(recordFilamentColorUse);
      if (categoryIds.length) bumpCategoriesRecentlyUsed(categoryIds);
      titleInput.value = '';
      linkInput.value = '';
      persistLastAddSelections();
      if (!state.keepAddSelections) resetQuickAddTagsAfterSubmit();
      saveState();
      render();
      showToast(prio >= 2 ? 'Added near the top' : 'Added');
    }

    document.getElementById('quickAddBtn').addEventListener('click', submit);
    document.getElementById('quickTitle').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') submit();
    });
    document.getElementById('quickLink').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') submit();
    });
    document.getElementById('quickLinkPaste').addEventListener('click', pasteLinkFromClipboard);
  }

  function wireUi() {
    document.querySelectorAll('.nav-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setView(btn.getAttribute('data-view'));
      });
    });

    document.getElementById('statusFilter').addEventListener('change', function () {
      state.statusFilter = this.value;
      saveState();
      renderQueue();
    });
    document.getElementById('itemSort').addEventListener('change', function () {
      state.itemSort = normalizeItemSort(this.value);
      saveState();
      renderQueue();
    });
    document.getElementById('categoryFilter').addEventListener('change', function () {
      state.categoryFilter = this.value;
      saveState();
      renderQueue();
    });

    document.getElementById('settingsBtn').addEventListener('click', function () {
      openModal('settingsModal');
    });
    document.getElementById('copyShareUrlBtn').addEventListener('click', function () {
      var url = SHARE_PAGE_URL;
      function done() { showToast('Copied share URL'); }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done).catch(function () {
          window.prompt('Copy this URL into the Shortcut Open URLs action', url);
        });
      } else {
        window.prompt('Copy this URL into the Shortcut Open URLs action', url);
      }
    });
    document.getElementById('settingsModalClose').addEventListener('click', function () {
      closeModal('settingsModal');
    });
    document.getElementById('settingsModal').addEventListener('click', function (e) {
      if (e.target.id === 'settingsModal') closeModal('settingsModal');
    });

    document.getElementById('exportBtn').addEventListener('click', exportBackup);
    document.getElementById('importBtn').addEventListener('click', function () {
      document.getElementById('importFile').click();
    });
    document.getElementById('importFile').addEventListener('change', function () {
      var file = this.files && this.files[0];
      this.value = '';
      if (file) handleImportFile(file);
    });
    document.getElementById('importFocusBtn').addEventListener('click', function () {
      document.getElementById('importFocusFile').click();
    });
    document.getElementById('importFocusFile').addEventListener('change', function () {
      var file = this.files && this.files[0];
      this.value = '';
      if (file) handleFocusExportFile(file);
    });
    document.getElementById('manageCategoriesBtn').addEventListener('click', function () {
      renderCategoriesManager();
      openModal('categoriesModal');
    });
    document.getElementById('manageFilamentBtn').addEventListener('click', function () {
      openFilamentManager();
    });
    document.getElementById('clearDoneBtn').addEventListener('click', function () {
      if (!confirm('Remove all done items?')) return;
      state.items = state.items.filter(function (t) { return t.status !== 'done'; });
      saveState();
      render();
      showToast('Cleared done items');
    });
    document.getElementById('resetBtn').addEventListener('click', function () {
      if (!confirm('Delete all 3D Print data on this device?')) return;
      state = {
        version: SCHEMA_VERSION,
        items: [],
        printers: [],
        timers: [],
        history: [],
        categories: [],
        filamentColors: [],
        filamentColorSortAt: 0,
        statusFilter: 'all',
        categoryFilter: 'all',
        keepAddSelections: false,
        lastAddSelections: null,
        itemSort: 'custom',
        historySort: 'closed-newest'
      };
      resetQuickAddSelections();
      ensureFilamentColors();
      saveState();
      closeModal('settingsModal');
      render();
      showToast('Reset complete');
    });

    document.getElementById('importModalClose').addEventListener('click', function () {
      closeModal('importModal');
      pendingImport = null;
    });
    document.getElementById('importMergeBtn').addEventListener('click', function () {
      applyImportSlice(pendingImport, 'merge');
      pendingImport = null;
      closeModal('importModal');
      closeModal('settingsModal');
    });
    document.getElementById('importReplaceBtn').addEventListener('click', function () {
      applyImportSlice(pendingImport, 'replace');
      pendingImport = null;
      closeModal('importModal');
      closeModal('settingsModal');
    });

    document.getElementById('categoriesModalClose').addEventListener('click', function () {
      closeModal('categoriesModal');
    });
    document.getElementById('bulkAddCategoriesBtn').addEventListener('click', function () {
      var input = document.getElementById('bulkAddCategoriesInput');
      addBulkCategories(input.value);
      input.value = '';
      renderCategoriesManager();
      render();
    });

    document.getElementById('filamentModalClose').addEventListener('click', function () {
      closeModal('filamentModal');
    });
    document.getElementById('filamentAddColorBtn').addEventListener('click', function () {
      openFilamentColorPicker({
        title: 'Add color',
        confirmLabel: 'Add color',
        onConfirm: function (hex) {
          addFilamentColor(hex);
          renderFilamentManager();
          render();
          showToast('Added filament color');
        }
      });
    });

    // Item editor
    document.getElementById('itemModalClose').addEventListener('click', function () {
      closeModal('itemModal');
    });
    document.getElementById('itemModal').addEventListener('click', function (e) {
      if (e.target.id === 'itemModal') closeModal('itemModal');
    });
    document.querySelectorAll('#itemPrioPicker .prio-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!editingDraft) return;
        editingDraft.priority = parseInt(btn.dataset.prio, 10);
        syncItemEditorPrio();
      });
    });
    document.querySelectorAll('#itemStatusPicker .status-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!editingDraft) return;
        editingDraft.status = btn.dataset.status;
        syncItemEditorStatus();
        syncWaitlistField();
      });
    });
    document.getElementById('itemMoveTopBtn').addEventListener('click', function () {
      if (!editingDraft || !editingItemId) return;
      var item = getItem(editingItemId);
      if (!item) return;
      moveItemToTop(item);
      saveState();
      showToast('Moved to top');
      render();
    });
    document.getElementById('itemPlateMinus').addEventListener('click', function () {
      if (!editingDraft) return;
      editingDraft.plateCount = Math.max(1, (editingDraft.plateCount || 1) - 1);
      document.getElementById('itemPlateCount').value = String(editingDraft.plateCount);
    });
    document.getElementById('itemPlatePlus').addEventListener('click', function () {
      if (!editingDraft) return;
      editingDraft.plateCount = Math.min(99, (editingDraft.plateCount || 1) + 1);
      document.getElementById('itemPlateCount').value = String(editingDraft.plateCount);
    });
    document.getElementById('itemPlateCount').addEventListener('change', function () {
      if (!editingDraft) return;
      editingDraft.plateCount = Math.max(1, Math.min(99, parseInt(this.value, 10) || 1));
      this.value = String(editingDraft.plateCount);
    });
    document.getElementById('generatePlatesBtn').addEventListener('click', function () {
      if (!editingDraft) return;
      var n = Math.max(1, parseInt(editingDraft.plateCount, 10) || 1);
      editingDraft.plates = makePlates(n, editingDraft.categoryIds);
      renderEditorPlates();
      showToast('Generated ' + n + ' plate' + (n === 1 ? '' : 's'));
    });
    document.getElementById('bulkPlatesBtn').addEventListener('click', function () {
      bulkPlateCategorySelected = new Set(editingDraft ? editingDraft.categoryIds || [] : []);
      bulkPlateCategoryAdding = false;
      document.getElementById('bulkPlatesInput').value = '';
      renderCategoryChipRow(
        document.getElementById('bulkPlateCategories'),
        function () { return bulkPlateCategorySelected; },
        function () { return bulkPlateCategoryAdding; },
        function (v) { bulkPlateCategoryAdding = v; },
        function () {}
      );
      openModal('bulkPlatesModal');
    });
    document.getElementById('bulkPlatesClose').addEventListener('click', function () {
      closeModal('bulkPlatesModal');
    });
    document.getElementById('bulkPlatesCancel').addEventListener('click', function () {
      closeModal('bulkPlatesModal');
    });
    document.getElementById('bulkPlatesApply').addEventListener('click', function () {
      if (!editingDraft) return;
      var names = document.getElementById('bulkPlatesInput').value
        .split('\n')
        .map(function (s) { return s.trim(); })
        .filter(Boolean);
      if (!names.length) {
        showToast('Enter at least one plate name', { error: true });
        return;
      }
      var cats = Array.from(bulkPlateCategorySelected);
      if (!editingDraft.plates) editingDraft.plates = [];
      names.forEach(function (name) {
        editingDraft.plates.push(normalizePlate({ name: name, categoryIds: cats }));
      });
      syncPlateCountFromPlates(editingDraft);
      document.getElementById('itemPlateCount').value = String(editingDraft.plateCount);
      closeModal('bulkPlatesModal');
      renderEditorPlates();
      showToast('Added ' + names.length + ' plate' + (names.length === 1 ? '' : 's'));
    });
    document.getElementById('keepAddSelectionsSetting').addEventListener('change', function () {
      setKeepAddSelections(this.checked);
    });
    document.getElementById('markReadyBtn').addEventListener('click', function () {
      if (!editingItemId || !editingDraft) return;
      editingDraft.title = document.getElementById('itemTitle').value;
      editingDraft.link = document.getElementById('itemLink').value;
      editingDraft.notes = document.getElementById('itemNotes').value;
      editingDraft.waitlistReason = document.getElementById('itemWaitlistReason').value;
      editingDraft.paid = document.getElementById('itemPaid').checked;
      editingDraft.ams = document.getElementById('itemAms').checked;
      if (!updateItemFromDraft()) return;
      closeModal('itemModal');
      openSlicePrinterModal(editingItemId);
    });
    document.getElementById('itemSaveBtn').addEventListener('click', function () {
      editingDraft.title = document.getElementById('itemTitle').value;
      editingDraft.link = document.getElementById('itemLink').value;
      editingDraft.notes = document.getElementById('itemNotes').value;
      editingDraft.waitlistReason = document.getElementById('itemWaitlistReason').value;
      editingDraft.paid = document.getElementById('itemPaid').checked;
      editingDraft.ams = document.getElementById('itemAms').checked;
      editingDraft.plateCount = Math.max(1, parseInt(document.getElementById('itemPlateCount').value, 10) || 1);
      if (!updateItemFromDraft()) return;
      closeModal('itemModal');
      render();
      showToast('Saved');
    });
    document.getElementById('itemDeleteBtn').addEventListener('click', function () {
      if (!editingItemId) return;
      if (!confirm('Delete this item?')) return;
      deleteItem(editingItemId);
      closeModal('itemModal');
      render();
      showToast('Deleted');
    });

    // Send modal
    document.getElementById('sendModalClose').addEventListener('click', function () {
      closeModal('sendModal');
    });
    document.getElementById('sendCancel').addEventListener('click', function () {
      closeModal('sendModal');
    });
    document.getElementById('sendConfirm').addEventListener('click', function () {
      var printerId = document.getElementById('sendPrinterSelect').value;
      var minutes = parseInt(document.getElementById('sendDuration').value, 10);
      var item = getItem(sendTargetItemId);
      if (!printerId) {
        showToast('Pick a printer', { error: true });
        return;
      }
      if (!minutes || minutes < 1) {
        showToast('Enter print time in minutes', { error: true });
        return;
      }
      startTimer({
        itemId: sendTargetItemId,
        itemTitle: item ? item.title : '',
        printerId: printerId,
        durationMinutes: minutes
      });
      closeModal('sendModal');
      render();
      showToast('Print started');
    });

    function dismissSlicePrompt() {
      pendingSliceItemId = null;
      closeModal('sliceModal');
    }
    document.getElementById('sliceModalClose').addEventListener('click', dismissSlicePrompt);
    document.getElementById('sliceCancel').addEventListener('click', dismissSlicePrompt);
    document.getElementById('sliceModal').addEventListener('click', function (e) {
      if (e.target.id === 'sliceModal') dismissSlicePrompt();
    });

    document.querySelectorAll('#printRatingStars .print-rating-star').forEach(function (btn) {
      btn.addEventListener('click', function () {
        syncPrintRatingStars(parseInt(btn.dataset.stars, 10));
      });
    });
    document.getElementById('printAgainYesBtn').addEventListener('click', function () {
      syncWouldPrintAgainButtons(true);
    });
    document.getElementById('printAgainNoBtn').addEventListener('click', function () {
      syncWouldPrintAgainButtons(false);
    });
    document.getElementById('printRatingContinue').addEventListener('click', function () {
      applyPrintFinished({ skipRating: false });
    });
    document.getElementById('printRatingSkip').addEventListener('click', skipPrintRating);
    document.getElementById('printRatingModalClose').addEventListener('click', dismissPrintFinishedModal);
    document.getElementById('printRatingModal').addEventListener('click', function (e) {
      if (e.target.id === 'printRatingModal') dismissPrintFinishedModal();
    });

    document.getElementById('closeOutPrintingBtn').addEventListener('click', closeOutChoosePrinting);
    document.getElementById('closeOutFinishedBtn').addEventListener('click', closeOutChooseFinished);
    document.getElementById('closeOutCancel').addEventListener('click', dismissCloseOutChoice);
    document.getElementById('closeOutModalClose').addEventListener('click', dismissCloseOutChoice);
    document.getElementById('closeOutModal').addEventListener('click', function (e) {
      if (e.target.id === 'closeOutModal') dismissCloseOutChoice();
    });
    document.getElementById('closeOutPrinterCancel').addEventListener('click', dismissCloseOutPrinter);
    document.getElementById('closeOutPrinterModalClose').addEventListener('click', dismissCloseOutPrinter);
    document.getElementById('closeOutPrinterModal').addEventListener('click', function (e) {
      if (e.target.id === 'closeOutPrinterModal') dismissCloseOutPrinter();
    });

    var historySortEl = document.getElementById('historySort');
    if (historySortEl) {
      historySortEl.addEventListener('change', function () {
        state.historySort = normalizeHistorySort(this.value);
        saveState();
        render();
      });
    }

    function dismissReprintPrompt() {
      pendingReprintItemId = null;
      pendingRatingHistoryId = null;
      closeModal('reprintModal');
    }
    document.getElementById('reprintModalClose').addEventListener('click', dismissReprintPrompt);
    document.getElementById('reprintNoBtn').addEventListener('click', dismissReprintPrompt);
    document.getElementById('reprintYesBtn').addEventListener('click', function () {
      var item = getItem(pendingReprintItemId);
      pendingReprintItemId = null;
      if (item) {
        addItem(cloneItemForReprint(item));
        showToast('Added to Will print again');
      }
      closeModal('reprintModal');
      render();
    });
    document.getElementById('reprintModal').addEventListener('click', function (e) {
      if (e.target.id === 'reprintModal') dismissReprintPrompt();
    });

    // Printer modal
    document.getElementById('addPrinterBtn').addEventListener('click', function () {
      openPrinterEditor(null);
    });
    document.getElementById('printerModalClose').addEventListener('click', function () {
      closeModal('printerModal');
    });
    document.getElementById('printerSaveBtn').addEventListener('click', function () {
      var name = document.getElementById('printerName').value.trim();
      if (!name) {
        showToast('Enter a printer name', { error: true });
        return;
      }
      if (editingPrinterId) {
        var p = getPrinter(editingPrinterId);
        if (p) {
          p.name = name;
          p.model = document.getElementById('printerModel').value.trim();
          p.notes = document.getElementById('printerNotes').value.trim();
        }
      } else {
        state.printers.push(normalizePrinter({
          name: name,
          model: document.getElementById('printerModel').value.trim(),
          notes: document.getElementById('printerNotes').value.trim()
        }));
      }
      saveState();
      closeModal('printerModal');
      render();
      showToast('Printer saved');
    });
    document.getElementById('printerDeleteBtn').addEventListener('click', function () {
      if (!editingPrinterId) return;
      if (!confirm('Delete this printer? History stays.')) return;
      state.printers = state.printers.filter(function (p) { return p.id !== editingPrinterId; });
      saveState();
      closeModal('printerModal');
      render();
      showToast('Printer deleted');
    });
    document.getElementById('printerStartTimerBtn').addEventListener('click', function () {
      if (!editingPrinterId) return;
      var minutes = parseInt(document.getElementById('printerTimerMinutes').value, 10);
      if (!minutes || minutes < 1) {
        showToast('Enter minutes', { error: true });
        return;
      }
      startTimer({
        printerId: editingPrinterId,
        itemTitle: 'Manual timer',
        durationMinutes: minutes
      });
      closeModal('printerModal');
      render();
      showToast('Timer started');
    });

    document.getElementById('clearHistoryBtn').addEventListener('click', function () {
      if (!state.history.length) return;
      if (!confirm('Clear print history?')) return;
      state.history = [];
      saveState();
      render();
      showToast('History cleared');
    });

    window.addEventListener('scroll', function () {
      document.querySelector('.app-header').classList.toggle('scrolled', window.scrollY > 4);
    }, { passive: true });

    wireQuickAdd();
  }

  function startTicker() {
    clearInterval(tickTimer);
    tickTimer = setInterval(function () {
      if (!state.timers.some(function (t) { return t.status === 'running'; })) return;
      if (currentView === 'printers') renderPrinters();
      else if (currentView === 'queue') renderQueue();
    }, 1000);
  }

  loadState();
  if (state.keepAddSelections) applyLastAddSelections();
  wireUi();
  render();
  startTicker();
  consumeShareQuery();
  loadOptimalResults();
  consumeViewQuery();
})();
