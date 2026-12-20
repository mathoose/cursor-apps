(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.JotLogic = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var STORAGE_KEY = "jot-v1";
  var VERSION = 1;
  var MAX_TEXT = 2000;
  var MAX_NAME = 80;
  var MAX_NOTE = 4000;
  var NOTE_COLORS = ["yellow", "pink", "blue", "green", "orange", "purple"];
  // Category colors reuse the sticky palette; null = no color (default row).
  var FOLDER_COLORS = NOTE_COLORS.slice();
  function cleanFolderColor(value) { return FOLDER_COLORS.indexOf(value) >= 0 ? value : null; }
  var MAX_TIMER_MINUTES = 24 * 60;
  var DEFAULT_SETTINGS = {
    timerShortcut: "Jot Timer",
    reminderShortcut: "Jot Reminder",
    timerReady: false,
    reminderReady: false,
    matrixFilter: "all",
  };
  // Importance, as in the Focus app: 3 high, 2 medium, 1 low, 0 not set.
  var PRIORITIES = [3, 2, 1, 0];
  var TODO_FOLDER_ID = "todo";

  var WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  var WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var PART_HOUR = { morning: 9, afternoon: 14, evening: 18, night: 20 };
  var DEFAULT_HOUR = 9;
  var TONIGHT_HOUR = 20;

  // ---- small helpers ----

  function assign(target) {
    for (var i = 1; i < arguments.length; i++) {
      var src = arguments[i];
      if (!src) continue;
      Object.keys(src).forEach(function (k) { target[k] = src[k]; });
    }
    return target;
  }

  function toDate(value) {
    if (value instanceof Date) return new Date(value.getTime());
    if (value == null || value === "") return new Date();
    return new Date(value);
  }

  function toIso(value) {
    return toDate(value).toISOString();
  }

  function isoOrNull(value) {
    if (value == null || value === "") return null;
    var d = new Date(value);
    return isNaN(d.getTime()) ? null : d.toISOString();
  }

  function cleanText(value, max) {
    return String(value == null ? "" : value).replace(/\s+/g, " ").trim().slice(0, max || MAX_TEXT);
  }

  function uid(prefix) {
    return (prefix || "j") + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  }

  /** A sticky keeps its line breaks, unlike a jotted line. */
  function cleanNote(value) {
    return String(value == null ? "" : value)
      .replace(/\r\n?/g, "\n")
      .replace(/[ \t]+$/gm, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim()
      .slice(0, MAX_NOTE);
  }

  /** Pasted text can hold several lines; each becomes its own line in Jot. */
  function splitLines(text) {
    return String(text == null ? "" : text)
      .split(/\r?\n/)
      .map(function (line) { return cleanText(line.replace(/^\s*(?:[-*•]|\[\s?\])\s+/, "")); })
      .filter(Boolean);
  }

  // ---- state ----

  function emptyState() {
    return { version: VERSION, items: [], lists: [], notes: [], folders: [], timers: [], settings: assign({}, DEFAULT_SETTINGS) };
  }

  function normalizeSettings(raw) {
    var src = raw && typeof raw === "object" ? raw : {};
    return {
      timerShortcut: cleanText(src.timerShortcut, 60) || DEFAULT_SETTINGS.timerShortcut,
      reminderShortcut: cleanText(src.reminderShortcut, 60) || DEFAULT_SETTINGS.reminderShortcut,
      timerReady: src.timerReady === true,
      reminderReady: src.reminderReady === true,
      // "all", "uncategorized", "folder:<id>" or "list:<id>". Legacy "inbox"
      // and bare list ids migrate on read; a deleted target reads as "all".
      matrixFilter: typeof src.matrixFilter === "string" && src.matrixFilter ? src.matrixFilter.slice(0, 80) : DEFAULT_SETTINGS.matrixFilter,
    };
  }

  function cleanCloseNote(value) {
    var v = cleanNote(value);
    return v || null;
  }
  function cleanCloseHistory(value) {
    if (!Array.isArray(value)) return [];
    return value.filter(function (e) { return e && typeof e === "object" && isoOrNull(e.closedAt); })
      .map(function (e) { return assign({}, e, { note: cleanCloseNote(e.note), closedAt: isoOrNull(e.closedAt) }); })
      .slice(-50);
  }
  function cleanPriority(value) {
    return value === 1 || value === 2 || value === 3 ? value : 0;
  }

  function normalizeState(raw) {
    var src = raw && typeof raw === "object" ? raw : {};
    var lists = [];
    var listIds = {};
    (Array.isArray(src.lists) ? src.lists : []).forEach(function (l) {
      if (!l || l.id == null || String(l.id) === "" || listIds[String(l.id)]) return;
      l = assign({}, l, { id: String(l.id) });
      listIds[l.id] = true;
      lists.push(assign({}, l, {
        id: l.id,
        name: cleanText(l.name, MAX_NAME) || "Untitled list",
        createdAt: isoOrNull(l.createdAt) || toIso(),
        expanded: l.expanded === true,
        archivedAt: isoOrNull(l.archivedAt),
      }));
    });

    var folders = [];
    var folderIds = {};
    var folderAlias = {};
    (Array.isArray(src.folders) ? src.folders : []).forEach(function (f) {
      if (!f || f.id == null || String(f.id) === "" || folderIds[String(f.id)]) return;
      f = assign({}, f, { id: String(f.id) });
      folderIds[f.id] = true;
      if (f.id === TODO_FOLDER_ID || cleanText(f.name, MAX_NAME).toLowerCase().replace(/[-_]/g, " ") === "to do") {
        folderAlias[f.id] = TODO_FOLDER_ID;
        return;
      }
      folders.push(assign({}, f, {
        id: f.id,
        name: cleanText(f.name, MAX_NAME) || "Untitled folder",
        createdAt: isoOrNull(f.createdAt) || toIso(),
        collapsed: f.collapsed === true,
        color: cleanFolderColor(f.color),
      }));
    });

    var notes = [];
    var noteIds = {};
    (Array.isArray(src.notes) ? src.notes : []).forEach(function (n) {
      if (!n || n.id == null || String(n.id) === "" || noteIds[String(n.id)]) return;
      var text = cleanNote(n.text);
      if (!text) return;
      n = assign({}, n, { id: String(n.id), folderId: n.folderId == null ? null : String(n.folderId) });
      noteIds[n.id] = true;
      var createdAt = isoOrNull(n.createdAt) || toIso();
      notes.push(assign({}, n, {
        id: n.id,
        text: text,
        color: NOTE_COLORS.indexOf(n.color) >= 0 ? n.color : NOTE_COLORS[0],
        folderId: n.folderId === TODO_FOLDER_ID || folderAlias[n.folderId] ? TODO_FOLDER_ID : n.folderId && folderIds[n.folderId] ? n.folderId : null,
        closedAt: isoOrNull(n.closedAt),
        closeNote: cleanCloseNote(n.closeNote),
        closeHistory: cleanCloseHistory(n.closeHistory),
        priority: cleanPriority(n.priority),
        sortOrder: typeof n.sortOrder === "number" && isFinite(n.sortOrder) ? n.sortOrder : null,
        createdAt: createdAt,
        updatedAt: isoOrNull(n.updatedAt) || createdAt,
      }));
    });

    // v12 order: legacy notes (no sortOrder) keep their array order within
    // their group; notes with a saved order keep it, gaps filled after.
    (function () {
      var groups = {};
      notes.forEach(function (n) {
        var key = (n.folderId || "") + "|" + (n.closedAt ? "c" : "o");
        (groups[key] = groups[key] || []).push(n);
      });
      Object.keys(groups).forEach(function (key) {
        var g = groups[key];
        var max = 0;
        g.forEach(function (n) { if (n.sortOrder != null && n.sortOrder > max) max = n.sortOrder; });
        var next = g.some(function (n) { return n.sortOrder != null; }) ? max + 1000 : 1000;
        g.forEach(function (n) { if (n.sortOrder == null) { n.sortOrder = next; next += 1000; } });
      });
    })();

    var items = [];
    var itemIds = {};
    (Array.isArray(src.items) ? src.items : []).forEach(function (it) {
      if (!it || it.id == null || String(it.id) === "" || itemIds[String(it.id)]) return;
      var text = cleanText(it.text);
      if (!text) return;
      it = assign({}, it, { id: String(it.id), listId: it.listId == null ? null : String(it.listId) });
      itemIds[it.id] = true;
      var done = it.done === true;
      var remindAt = isoOrNull(it.remindAt);
      items.push(assign({}, it, {
        id: it.id,
        text: text,
        done: done,
        createdAt: isoOrNull(it.createdAt) || toIso(),
        doneAt: done ? isoOrNull(it.doneAt) || toIso() : null,
        listId: it.listId && listIds[it.listId] ? it.listId : null,
        remindAt: remindAt,
        handedOff: !!remindAt && it.handedOff === true,
        priority: cleanPriority(it.priority),
      }));
    });

    var timers = [];
    var timerIds = {};
    (Array.isArray(src.timers) ? src.timers : []).forEach(function (t) {
      if (!t || t.id == null || String(t.id) === "" || timerIds[String(t.id)]) return;
      t = assign({}, t, { id: String(t.id) });
      var endsAt = isoOrNull(t.endsAt);
      var minutes = Math.round(Number(t.minutes));
      if (!endsAt || !(minutes >= 1) || minutes > MAX_TIMER_MINUTES) return;
      timerIds[t.id] = true;
      timers.push(assign({}, t, {
        id: t.id,
        label: cleanText(t.label, 200),
        minutes: minutes,
        endsAt: endsAt,
        handedOff: t.handedOff === true,
      }));
    });

    return assign({}, src, {
      version: VERSION,
      items: items,
      lists: lists,
      notes: notes,
      folders: folders,
      timers: timers,
      settings: normalizeSettings(src.settings),
    });
  }

  function findItem(state, id) {
    for (var i = 0; i < state.items.length; i++) if (state.items[i].id === id) return state.items[i];
    return null;
  }

  function findList(state, id) {
    for (var i = 0; i < state.lists.length; i++) if (state.lists[i].id === id) return state.lists[i];
    return null;
  }

  function validListId(state, listId) {
    return listId && findList(state, listId) ? listId : null;
  }

  function mapItem(state, id, fn) {
    var changed = false;
    var items = state.items.map(function (it) {
      if (it.id !== id) return it;
      var next = fn(it);
      if (next !== it) changed = true;
      return next;
    });
    return changed ? assign({}, state, { items: items }) : state;
  }

  /** New lines go on top, so the thing just typed shows up right under the box. */
  function addItem(state, opts) {
    opts = opts || {};
    var text = cleanText(opts.text);
    if (!text) return state;
    var remindAt = isoOrNull(opts.remindAt);
    var item = {
      id: opts.id || uid("i"),
      text: text,
      done: false,
      createdAt: toIso(opts.now),
      doneAt: null,
      listId: validListId(state, opts.listId),
      remindAt: remindAt,
      handedOff: !!remindAt && opts.handedOff === true,
      priority: cleanPriority(opts.priority),
    };
    return assign({}, state, { items: [item].concat(state.items) });
  }

  function setPriority(state, id, priority) {
    var clean = cleanPriority(priority);
    return mapItem(state, id, function (it) {
      return it.priority === clean ? it : assign({}, it, { priority: clean });
    });
  }

  /**
   * Canonical matrix filter: "all", "uncategorized", "folder:<id|todo>" or
   * "list:<id>". Legacy saved values migrate: "inbox" (the removed tab) is
   * now Uncategorized, and a bare list id is that list. Deleted targets
   * fall back to "all" so nothing silently disappears.
   */
  function matrixFilter(state, filter) {
    if (filter === "uncategorized" || filter === "inbox") return "uncategorized";
    if (typeof filter === "string" && filter.indexOf("folder:") === 0) {
      var folderId = filter.slice("folder:".length);
      return folderId === TODO_FOLDER_ID || findFolder(state, folderId) ? "folder:" + folderId : "all";
    }
    if (typeof filter === "string" && filter.indexOf("list:") === 0) {
      var listId = filter.slice("list:".length);
      return findList(state, listId) ? "list:" + listId : "all";
    }
    if (filter && findList(state, filter)) return "list:" + filter;
    return "all";
  }

  /** Filter chips for the matrix: All, Uncategorized, To do, categories, lists. */
  function matrixCategories(state) {
    var cats = [
      { id: "all", name: "All" },
      { id: "uncategorized", name: "Uncategorized" },
      { id: "folder:" + TODO_FOLDER_ID, name: "To do" },
    ];
    state.folders.forEach(function (f) { cats.push({ id: "folder:" + f.id, name: f.name, color: cleanFolderColor(f.color) }); });
    activeLists(state).forEach(function (l) { cats.push({ id: "list:" + l.id, name: l.name }); });
    return cats;
  }

  /**
   * Every open jot, grouped by importance: Board stickies (any category or
   * loose) AND list lines (any list or uncategorized). Closed stickies and
   * checked lines are excluded. Entries carry kind + category tag so the
   * matrix can open the right sheet for each.
   */
  function matrixEntries(state, filter) {
    var scope = matrixFilter(state, filter);
    var groups = { 3: [], 2: [], 1: [], 0: [] };
    function push(entry) {
      if (scope !== "all" && entry.categoryId !== scope) return;
      groups[cleanPriority(entry.priority)].push(entry);
    }
    (scope.indexOf("folder:") === 0 ? sortedNotes(state.notes) : state.notes).forEach(function (n) {
      if (n.closedAt) return;
      var folder = n.folderId && n.folderId !== TODO_FOLDER_ID ? findFolder(state, n.folderId) : null;
      push({
        kind: "note", id: n.id, text: n.text, priority: cleanPriority(n.priority), color: n.color,
        categoryId: n.folderId ? "folder:" + n.folderId : "uncategorized",
        categoryName: n.folderId === TODO_FOLDER_ID ? "To do" : folder ? folder.name : "Uncategorized",
      });
    });
    state.items.forEach(function (it) {
      if (it.done) return;
      var list = it.listId ? findList(state, it.listId) : null;
      if (list && list.archivedAt) return; // archived lists leave the matrix
      push({
        kind: "item", id: it.id, text: it.text, priority: cleanPriority(it.priority),
        categoryId: list ? "list:" + list.id : "uncategorized",
        categoryName: list ? list.name : "Uncategorized",
      });
    });
    return groups;
  }

  /** Back-compat name: now returns unified matrix entries, not just lines. */
  function matrixItems(state, filter) {
    return matrixEntries(state, filter);
  }

  function openCount(state, filter) {
    var groups = matrixItems(state, filter);
    return PRIORITIES.reduce(function (sum, p) { return sum + groups[p].length; }, 0);
  }

  function updateItemText(state, id, text) {
    var clean = cleanText(text);
    if (!clean) return state;
    return mapItem(state, id, function (it) {
      return it.text === clean ? it : assign({}, it, { text: clean });
    });
  }

  function toggleItem(state, id, now) {
    return mapItem(state, id, function (it) {
      return assign({}, it, { done: !it.done, doneAt: it.done ? null : toIso(now) });
    });
  }

  function setReminder(state, id, when, handedOff) {
    var iso = isoOrNull(when);
    return mapItem(state, id, function (it) {
      return assign({}, it, { remindAt: iso, handedOff: !!iso && handedOff === true });
    });
  }

  function clearReminder(state, id) {
    return setReminder(state, id, null, false);
  }

  function moveItem(state, id, listId) {
    var item = findItem(state, id);
    if (!item) return state;
    var target = validListId(state, listId);
    if (item.listId === target) return state;
    var moved = assign({}, item, { listId: target });
    var rest = state.items.filter(function (it) { return it.id !== id; });
    return assign({}, state, { items: [moved].concat(rest) });
  }

  /** Removes matching lines and reports where they were, so an Undo can put them back. */
  function takeItems(state, predicate) {
    var removed = [];
    var items = [];
    state.items.forEach(function (it, index) {
      if (predicate(it)) removed.push({ item: it, index: index });
      else items.push(it);
    });
    if (!removed.length) return { state: state, removed: removed };
    return { state: assign({}, state, { items: items }), removed: removed };
  }

  function restoreItems(state, removed) {
    var items = state.items.slice();
    var have = {};
    items.forEach(function (it) { have[it.id] = true; });
    (removed || []).slice().sort(function (a, b) { return a.index - b.index; }).forEach(function (entry) {
      if (!entry || !entry.item || have[entry.item.id]) return;
      have[entry.item.id] = true;
      var item = assign({}, entry.item, { listId: validListId(state, entry.item.listId) });
      items.splice(Math.min(Math.max(entry.index, 0), items.length), 0, item);
    });
    return assign({}, state, { items: items });
  }

  function inScope(item, listId) {
    return (item.listId || null) === (listId || null);
  }

  function visibleItems(state, listId) {
    var open = [];
    var done = [];
    state.items.forEach(function (it) {
      if (!inScope(it, listId)) return;
      (it.done ? done : open).push(it);
    });
    done.sort(function (a, b) { return Date.parse(b.doneAt) - Date.parse(a.doneAt); });
    return { open: open, done: done };
  }

  function listProgress(state, listId) {
    var total = 0;
    var done = 0;
    state.items.forEach(function (it) {
      if (!inScope(it, listId)) return;
      total += 1;
      if (it.done) done += 1;
    });
    return { done: done, total: total };
  }

  function addList(state, opts) {
    opts = opts || {};
    var name = cleanText(opts.name, MAX_NAME);
    if (!name) return state;
    var list = { id: opts.id || uid("l"), name: name, createdAt: toIso(opts.now), expanded: false, archivedAt: null };
    return assign({}, state, { lists: [list].concat(state.lists) });
  }

  function renameList(state, id, name) {
    var clean = cleanText(name, MAX_NAME);
    if (!clean) return state;
    var changed = false;
    var lists = state.lists.map(function (l) {
      if (l.id !== id || l.name === clean) return l;
      changed = true;
      return assign({}, l, { name: clean });
    });
    return changed ? assign({}, state, { lists: lists }) : state;
  }

  function removeList(state, id) {
    var index = -1;
    state.lists.forEach(function (l, i) { if (l.id === id) index = i; });
    if (index < 0) return { state: state, list: null, index: -1, removed: [] };
    var taken = takeItems(state, function (it) { return it.listId === id; });
    var lists = state.lists.filter(function (l) { return l.id !== id; });
    return {
      state: assign({}, taken.state, { lists: lists }),
      list: state.lists[index],
      index: index,
      removed: taken.removed,
    };
  }

  function restoreList(state, snapshot) {
    if (!snapshot || !snapshot.list || findList(state, snapshot.list.id)) return state;
    var lists = state.lists.slice();
    lists.splice(Math.min(Math.max(snapshot.index, 0), lists.length), 0, snapshot.list);
    return restoreItems(assign({}, state, { lists: lists }), snapshot.removed);
  }

  /** Copies a list as a fresh one: same lines, nothing checked, no reminders. */
  function duplicateList(state, id, opts) {
    opts = opts || {};
    var source = findList(state, id);
    if (!source) return state;
    var now = toIso(opts.now);
    var copy = {
      id: opts.id || uid("l"),
      name: cleanText(source.name + " copy", MAX_NAME),
      createdAt: now,
      expanded: false,
      archivedAt: null,
    };
    var n = 0;
    var copies = state.items
      .filter(function (it) { return it.listId === id; })
      .map(function (it) {
        n += 1;
        return {
          id: opts.itemId ? opts.itemId(it, n) : uid("i"),
          text: it.text,
          done: false,
          createdAt: now,
          doneAt: null,
          listId: copy.id,
          remindAt: null,
          handedOff: false,
          priority: it.priority,
        };
      });
    return assign({}, state, { lists: [copy].concat(state.lists), items: copies.concat(state.items) });
  }

  function uncheckAll(state, listId) {
    var changed = [];
    var items = state.items.map(function (it) {
      if (!inScope(it, listId) || !it.done) return it;
      changed.push({ id: it.id, doneAt: it.doneAt });
      return assign({}, it, { done: false, doneAt: null });
    });
    if (!changed.length) return { state: state, changed: changed };
    return { state: assign({}, state, { items: items }), changed: changed };
  }

  function recheck(state, changed) {
    var byId = {};
    (changed || []).forEach(function (c) { byId[c.id] = c; });
    var items = state.items.map(function (it) {
      var c = byId[it.id];
      if (!c || it.done) return it;
      return assign({}, it, { done: true, doneAt: c.doneAt || toIso() });
    });
    return assign({}, state, { items: items });
  }

  /** Whether a list shows its lines on the Lists tab without being opened. */
  function setListExpanded(state, id, expanded) {
    var want = expanded === true;
    var changed = false;
    var lists = state.lists.map(function (l) {
      if (l.id !== id || l.expanded === want) return l;
      changed = true;
      return assign({}, l, { expanded: want });
    });
    return changed ? assign({}, state, { lists: lists }) : state;
  }

  function setAllListsExpanded(state, expanded) {
    var want = expanded === true;
    var changed = false;
    var lists = state.lists.map(function (l) {
      if (l.expanded === want) return l;
      changed = true;
      return assign({}, l, { expanded: want });
    });
    return changed ? assign({}, state, { lists: lists }) : state;
  }

  // ---- archive + grab from previous lists (v11) ----

  function activeLists(state) {
    return state.lists.filter(function (l) { return !l.archivedAt; });
  }
  function archivedLists(state) {
    return state.lists.filter(function (l) { return !!l.archivedAt; })
      .slice().sort(function (a, b) { return Date.parse(b.archivedAt) - Date.parse(a.archivedAt); });
  }
  /** Every line checked and at least one line: ready for the archive square. */
  function isFullyChecked(state, listId) {
    var p = listProgress(state, listId);
    return p.total > 0 && p.done === p.total;
  }
  function setListArchived(state, id, archivedAt) {
    var changed = false;
    var lists = state.lists.map(function (l) {
      if (l.id !== id || (l.archivedAt || null) === archivedAt) return l;
      changed = true;
      return assign({}, l, { archivedAt: archivedAt, expanded: archivedAt ? false : l.expanded });
    });
    return changed ? assign({}, state, { lists: lists }) : state;
  }
  function archiveList(state, id, now) {
    if (!findList(state, id)) return state;
    return setListArchived(state, id, toIso(now));
  }
  function unarchiveList(state, id) {
    if (!findList(state, id)) return state;
    return setListArchived(state, id, null);
  }
  /** Previous lists to grab from: archived first (newest archive), then other active lists. */
  function previousLists(state, excludeId) {
    var rest = activeLists(state).filter(function (l) { return l.id !== excludeId; });
    return archivedLists(state).filter(function (l) { return l.id !== excludeId; }).concat(rest);
  }
  function listItems(state, listId) {
    return state.items.filter(function (it) { return it.listId === listId; });
  }
  function grabKey(text) { return cleanText(text).toLowerCase(); }
  /**
   * Copy lines from a previous list into the target list, unchecked.
   * Lines whose text is already on the target (checked or not) are skipped.
   * itemIds (optional) filters to those lines; otherwise the whole list.
   */
  function grabItems(state, sourceListId, targetListId, opts) {
    opts = opts || {};
    var target = findList(state, targetListId);
    if (!target || target.archivedAt || !findList(state, sourceListId) || sourceListId === targetListId) {
      return { state: state, added: 0 };
    }
    var have = {};
    listItems(state, targetListId).forEach(function (it) { have[grabKey(it.text)] = true; });
    var wanted = opts.itemIds ? {} : null;
    if (wanted) opts.itemIds.forEach(function (id) { wanted[id] = true; });
    var now = toIso(opts.now);
    var copies = [];
    listItems(state, sourceListId).forEach(function (it) {
      if (wanted && !wanted[it.id]) return;
      if (have[grabKey(it.text)]) return;
      have[grabKey(it.text)] = true;
      copies.push({
        id: opts.itemId ? opts.itemId(it, copies.length + 1) : uid("i"),
        text: it.text, done: false, createdAt: now, doneAt: null,
        listId: targetListId, remindAt: null, handedOff: false,
        priority: cleanPriority(it.priority),
      });
    });
    if (!copies.length) return { state: state, added: 0 };
    return { state: assign({}, state, { items: copies.concat(state.items) }), added: copies.length };
  }

  // ---- stickies and folders ----

  function findNote(state, id) {
    for (var i = 0; i < state.notes.length; i++) if (state.notes[i].id === id) return state.notes[i];
    return null;
  }

  function findFolder(state, id) {
    for (var i = 0; i < state.folders.length; i++) if (state.folders[i].id === id) return state.folders[i];
    return null;
  }

  function validFolderId(state, folderId) {
    return folderId === TODO_FOLDER_ID || (folderId && findFolder(state, folderId)) ? folderId : null;
  }
  function isTodoName(name) {
    return cleanText(name, MAX_NAME).toLowerCase().replace(/[-_]/g, " ") === "to do";
  }

  /** The next sticky takes the color after the newest one, so neighbours differ. */
  function nextNoteColor(state) {
    if (!state.notes.length) return NOTE_COLORS[0];
    return NOTE_COLORS[(NOTE_COLORS.indexOf(state.notes[0].color) + 1) % NOTE_COLORS.length];
  }

  function addNote(state, opts) {
    opts = opts || {};
    var text = cleanNote(opts.text);
    if (!text) return state;
    var now = toIso(opts.now);
    var note = {
      id: opts.id || uid("n"),
      text: text,
      color: NOTE_COLORS.indexOf(opts.color) >= 0 ? opts.color : nextNoteColor(state),
      folderId: validFolderId(state, opts.folderId),
      closedAt: null,
      closeNote: null,
      closeHistory: [],
      priority: cleanPriority(opts.priority),
      sortOrder: (function () {
        var min = 0;
        state.notes.forEach(function (n) {
          if ((n.folderId || null) === validFolderId(state, opts.folderId) && !n.closedAt && typeof n.sortOrder === "number" && n.sortOrder < min) min = n.sortOrder;
        });
        return min - 1000;
      })(),
      createdAt: now,
      updatedAt: now,
    };
    return assign({}, state, { notes: [note].concat(state.notes) });
  }

  function updateNote(state, id, patch, now) {
    patch = patch || {};
    var changed = false;
    var notes = state.notes.map(function (n) {
      if (n.id !== id) return n;
      var text = "text" in patch ? cleanNote(patch.text) || n.text : n.text;
      var color = NOTE_COLORS.indexOf(patch.color) >= 0 ? patch.color : n.color;
      var priority = "priority" in patch ? cleanPriority(patch.priority) : cleanPriority(n.priority);
      var closedAt = "closedAt" in patch ? isoOrNull(patch.closedAt) : isoOrNull(n.closedAt);
      var closeNote = "closeNote" in patch ? cleanCloseNote(patch.closeNote) : cleanCloseNote(n.closeNote);
      var closeHistory = "closeHistory" in patch ? cleanCloseHistory(patch.closeHistory) : cleanCloseHistory(n.closeHistory);
      if (text === n.text && color === n.color && priority === cleanPriority(n.priority) && closedAt === isoOrNull(n.closedAt) && closeNote === cleanCloseNote(n.closeNote) && JSON.stringify(closeHistory) === JSON.stringify(cleanCloseHistory(n.closeHistory))) return n;
      changed = true;
      return assign({}, n, { text: text, color: color, priority: priority, closedAt: closedAt, closeNote: closeNote, closeHistory: closeHistory, updatedAt: toIso(now) });
    });
    return changed ? assign({}, state, { notes: notes }) : state;
  }

  function sortedNotes(notes) {
    return notes.map(function (n, i) { return { n: n, i: i }; })
      .sort(function (a, b) {
        var ao = typeof a.n.sortOrder === "number" ? a.n.sortOrder : 0;
        var bo = typeof b.n.sortOrder === "number" ? b.n.sortOrder : 0;
        return ao - bo || a.i - b.i;
      }).map(function (x) { return x.n; });
  }
  /** Files a sticky in a folder, or takes it out when folderId is empty. It lands first in its new place. */
  function moveNote(state, id, folderId) {
    return reorderNote(state, id, folderId, "__first__");
  }
  /**
   * v12: place a sticky in a group (folderId, or null = loose board) at an
   * exact position: before beforeId, "__first__" for the top, or null/omitted
   * for the end. The whole target group is renumbered so order is stable and
   * exportable; other groups keep their order untouched.
   */
  function reorderNote(state, id, folderId, beforeId) {
    var note = findNote(state, id);
    if (!note || note.closedAt) return state;
    var target = validFolderId(state, folderId);
    if (beforeId === "__first__" && (note.folderId || null) === target) return state;
    var group = sortedNotes(state.notes.filter(function (n) {
      return n.id !== id && !n.closedAt && (n.folderId || null) === target;
    }));
    var at = group.length;
    if (beforeId === "__first__") at = 0;
    else if (beforeId) {
      for (var i = 0; i < group.length; i++) if (group[i].id === beforeId) { at = i; break; }
    }
    group.splice(at, 0, note);
    var order = {};
    group.forEach(function (n, i) { order[n.id] = (i + 1) * 1000; });
    var changed = false;
    var notes = state.notes.map(function (n) {
      if (!(n.id in order)) return n;
      var folder = n.id === id ? target : n.folderId;
      if (n.sortOrder === order[n.id] && (n.folderId || null) === folder) return n;
      changed = true;
      return assign({}, n, { folderId: folder, sortOrder: order[n.id] });
    });
    if (!changed) return state;
    // Keep the moved sticky first in the array too (newest-color + legacy readers).
    notes.sort(function (a, b) { return (a.id === id ? -1 : 0) - (b.id === id ? -1 : 0); });
    return assign({}, state, { notes: notes });
  }
  /** Fallback arrows: swap with the neighbour in the same open group. dir -1 earlier, +1 later. */
  function nudgeNote(state, id, dir) {
    var note = findNote(state, id);
    if (!note || note.closedAt) return state;
    var group = notesIn(state, note.folderId, false);
    var i = -1;
    group.forEach(function (n, j) { if (n.id === id) i = j; });
    var j = i + (dir < 0 ? -1 : 1);
    if (i < 0 || j < 0 || j >= group.length) return state;
    // Moving later = land before the note after the neighbour (or at the end).
    var beforeId = dir < 0 ? group[j].id : (group[j + 1] ? group[j + 1].id : null);
    return reorderNote(state, id, note.folderId, beforeId);
  }

  function takeNote(state, id) {
    var index = -1;
    state.notes.forEach(function (n, i) { if (n.id === id) index = i; });
    if (index < 0) return { state: state, removed: null };
    var notes = state.notes.filter(function (n) { return n.id !== id; });
    return { state: assign({}, state, { notes: notes }), removed: { note: state.notes[index], index: index } };
  }

  function restoreNote(state, removed) {
    if (!removed || !removed.note || findNote(state, removed.note.id)) return state;
    var notes = state.notes.slice();
    var note = assign({}, removed.note, { folderId: validFolderId(state, removed.note.folderId) });
    notes.splice(Math.min(Math.max(removed.index, 0), notes.length), 0, note);
    return assign({}, state, { notes: notes });
  }

  function notesIn(state, folderId, closed) {
    var target = folderId || null;
    return sortedNotes(state.notes.filter(function (n) {
      if ((n.folderId || null) !== target) return false;
      if (closed === true) return !!n.closedAt;
      if (closed === false) return !n.closedAt;
      return true;
    }));
  }
  function closeNote(state, id, now, noteText) {
    var note = findNote(state, id);
    if (!note || note.closedAt) return state;
    var at = toIso(now);
    var text = cleanCloseNote(noteText);
    var history = cleanCloseHistory(note.closeHistory).concat([{ note: text, closedAt: at }]);
    return updateNote(state, id, { closedAt: at, closeNote: text, closeHistory: history }, now);
  }
  /** Edit the latest close-out note (expanded view); history's last entry follows. */
  function setCloseNote(state, id, noteText, now) {
    var note = findNote(state, id);
    if (!note) return state;
    var text = cleanCloseNote(noteText);
    var history = cleanCloseHistory(note.closeHistory);
    if (history.length) history[history.length - 1] = assign({}, history[history.length - 1], { note: text });
    else if (text) history = [{ note: text, closedAt: isoOrNull(note.closedAt) || toIso(now) }];
    return updateNote(state, id, { closeNote: text, closeHistory: history }, now);
  }
  // ---- v13 bulk select ----
  function openNoteIds(state, ids) {
    var seen = {}, out = [];
    (ids || []).forEach(function (id) {
      var n = findNote(state, id);
      if (n && !n.closedAt && !seen[id]) { seen[id] = true; out.push(id); }
    });
    return out;
  }
  function closeNotes(state, ids, now, noteText) {
    var next = state;
    openNoteIds(state, ids).forEach(function (id) { next = closeNote(next, id, now, noteText); });
    return next;
  }
  function reopenNotes(state, ids, now) {
    var next = state;
    (ids || []).forEach(function (id) { next = reopenNote(next, id, now); });
    return next;
  }
  function takeNotes(state, ids) {
    var want = {};
    openNoteIds(state, ids).forEach(function (id) { want[id] = true; });
    var removed = [];
    state.notes.forEach(function (n, i) { if (want[n.id]) removed.push({ note: n, index: i }); });
    if (!removed.length) return { state: state, removed: [] };
    return { state: assign({}, state, { notes: state.notes.filter(function (n) { return !want[n.id]; }) }), removed: removed };
  }
  function restoreNotes(state, removed) {
    var next = state;
    (removed || []).slice().sort(function (a, b) { return a.index - b.index; }).forEach(function (r) {
      next = restoreNote(next, r);
    });
    return next;
  }
  /** Move many open stickies to a folder (null = loose board), appended in the given order. */
  function moveNotes(state, ids, folderId) {
    var moving = openNoteIds(state, ids);
    if (!moving.length) return state;
    var target = validFolderId(state, folderId);
    var movingSet = {};
    moving.forEach(function (id) { movingSet[id] = true; });
    // Stickies already in the target keep their spots; newcomers append in order.
    var group = sortedNotes(state.notes.filter(function (n) {
      return !n.closedAt && (n.folderId || null) === target;
    })).concat(moving.filter(function (id) {
      return (findNote(state, id).folderId || null) !== target;
    }).map(function (id) { return findNote(state, id); }));
    var order = {};
    group.forEach(function (n, i) { order[n.id] = (i + 1) * 1000; });
    var changed = false;
    var notes = state.notes.map(function (n) {
      if (!(n.id in order)) return n;
      var folder = movingSet[n.id] ? target : n.folderId;
      if (n.sortOrder === order[n.id] && (n.folderId || null) === folder) return n;
      changed = true;
      return assign({}, n, { folderId: folder, sortOrder: order[n.id] });
    });
    return changed ? assign({}, state, { notes: notes }) : state;
  }
  /** Undo a bulk move: put each sticky back in its folder at its old sortOrder. */
  function restoreNotePositions(state, positions) {
    var byId = {};
    (positions || []).forEach(function (p) { if (p && p.id) byId[p.id] = p; });
    var changed = false;
    var notes = state.notes.map(function (n) {
      var p = byId[n.id];
      if (!p) return n;
      var folder = validFolderId(state, p.folderId);
      if ((n.folderId || null) === folder && n.sortOrder === p.sortOrder) return n;
      changed = true;
      return assign({}, n, { folderId: folder, sortOrder: p.sortOrder });
    });
    return changed ? assign({}, state, { notes: notes }) : state;
  }
  function reopenNote(state, id, now) {
    var note = findNote(state, id);
    if (!note || !note.closedAt) return state;
    return updateNote(state, id, { closedAt: null }, now);
  }
  function setNotePriority(state, id, priority, now) {
    return updateNote(state, id, { priority: priority }, now);
  }
  /** Open to-dos in board order (v12: the order he dragged them into). */
  function todoNotes(state) {
    return notesIn(state, TODO_FOLDER_ID, false);
  }

  function addFolder(state, opts) {
    opts = opts || {};
    var name = cleanText(opts.name, MAX_NAME);
    if (!name || isTodoName(name)) return state;
    var folder = { id: opts.id || uid("f"), name: name, createdAt: toIso(opts.now), collapsed: false, color: cleanFolderColor(opts.color) };
    return assign({}, state, { folders: [folder].concat(state.folders) });
  }

  function mapFolder(state, id, fn) {
    var changed = false;
    var folders = state.folders.map(function (f) {
      if (f.id !== id) return f;
      var next = fn(f);
      if (next !== f) changed = true;
      return next;
    });
    return changed ? assign({}, state, { folders: folders }) : state;
  }

  function renameFolder(state, id, name) {
    var clean = cleanText(name, MAX_NAME);
    if (!clean) return state;
    return mapFolder(state, id, function (f) {
      return f.name === clean ? f : assign({}, f, { name: clean });
    });
  }

  function setFolderColor(state, id, color) {
    var clean = cleanFolderColor(color);
    return mapFolder(state, id, function (f) {
      return cleanFolderColor(f.color) === clean ? f : assign({}, f, { color: clean });
    });
  }

  function setFolderCollapsed(state, id, collapsed) {
    var want = collapsed === true;
    return mapFolder(state, id, function (f) {
      return f.collapsed === want ? f : assign({}, f, { collapsed: want });
    });
  }

  function setAllFoldersCollapsed(state, collapsed) {
    var want = collapsed === true, changed = false;
    var folders = state.folders.map(function (f) {
      if (f.collapsed === want) return f;
      changed = true; return assign({}, f, { collapsed: want });
    });
    return changed ? assign({}, state, { folders: folders }) : state;
  }

  /** Deleting a folder never deletes stickies: they go back to the loose pile. */
  function removeFolder(state, id) {
    if (id === TODO_FOLDER_ID) return { state: state, folder: null, index: -1, noteIds: [] };
    var index = -1;
    state.folders.forEach(function (f, i) { if (f.id === id) index = i; });
    if (index < 0) return { state: state, folder: null, index: -1, noteIds: [] };
    var noteIds = [];
    var sortOrders = {};
    var seq = 0;
    var notes = state.notes.map(function (n) {
      if (n.folderId !== id) return n;
      noteIds.push(n.id);
      sortOrders[n.id] = n.sortOrder;
      return assign({}, n, { folderId: null });
    });
    // Loose group renumbered in array order so freed stickies keep their spots.
    notes = notes.map(function (n) {
      if (n.closedAt || n.folderId) return n;
      if (!(n.id in sortOrders)) sortOrders[n.id] = n.sortOrder;
      seq += 1000;
      return n.sortOrder === seq ? n : assign({}, n, { sortOrder: seq });
    });
    var folders = state.folders.filter(function (f) { return f.id !== id; });
    return {
      state: assign({}, state, { folders: folders, notes: notes }),
      folder: state.folders[index],
      index: index,
      noteIds: noteIds,
      sortOrders: sortOrders,
    };
  }

  /** Puts a deleted folder back, with the stickies it held that have not been filed elsewhere since. */
  function restoreFolder(state, snapshot) {
    if (!snapshot || !snapshot.folder || findFolder(state, snapshot.folder.id)) return state;
    var folders = state.folders.slice();
    folders.splice(Math.min(Math.max(snapshot.index, 0), folders.length), 0, snapshot.folder);
    var back = {};
    (snapshot.noteIds || []).forEach(function (noteId) { back[noteId] = true; });
    var notes = state.notes.map(function (n) {
      if (back[n.id] && !n.folderId) return assign({}, n, { folderId: snapshot.folder.id, sortOrder: snapshot.sortOrders && n.id in snapshot.sortOrders ? snapshot.sortOrders[n.id] : n.sortOrder });
      if (!n.folderId && snapshot.sortOrders && n.id in snapshot.sortOrders) return assign({}, n, { sortOrder: snapshot.sortOrders[n.id] });
      return n;
    });
    return assign({}, state, { folders: folders, notes: notes });
  }

  function addTimer(state, opts) {
    opts = opts || {};
    var minutes = Math.round(Number(opts.minutes));
    if (!(minutes >= 1) || minutes > MAX_TIMER_MINUTES) return state;
    var timer = {
      id: opts.id || uid("t"),
      label: cleanText(opts.label, 200),
      minutes: minutes,
      endsAt: new Date(toDate(opts.now).getTime() + minutes * 60000).toISOString(),
      handedOff: opts.handedOff === true,
    };
    return assign({}, state, { timers: [timer].concat(state.timers) });
  }

  function removeTimer(state, id) {
    var timers = state.timers.filter(function (t) { return t.id !== id; });
    return timers.length === state.timers.length ? state : assign({}, state, { timers: timers });
  }

  function timerLeftMs(timer, now) {
    return Date.parse(timer.endsAt) - toDate(now).getTime();
  }

  function sortedTimers(state) {
    return state.timers.slice().sort(function (a, b) { return Date.parse(a.endsAt) - Date.parse(b.endsAt); });
  }

  function dueItems(state, now) {
    var t = toDate(now).getTime();
    return state.items
      .filter(function (it) { return !it.done && it.remindAt && Date.parse(it.remindAt) <= t; })
      .sort(function (a, b) { return Date.parse(a.remindAt) - Date.parse(b.remindAt); });
  }

  function updateSettings(state, patch) {
    return assign({}, state, { settings: normalizeSettings(assign({}, state.settings, patch)) });
  }

  /**
   * Adds whatever the incoming copy has that this phone does not. Nothing here is overwritten.
   * Timers are left out: one from a backup has long since finished.
   */
  function mergeState(existing, incoming) {
    var a = normalizeState(existing);
    var b = normalizeState(incoming);
    function union(mine, theirs) {
      var have = {};
      mine.forEach(function (x) { have[x.id] = true; });
      return mine.concat(theirs.filter(function (x) { return !have[x.id]; }));
    }
    return normalizeState({
      version: VERSION,
      lists: union(a.lists, b.lists),
      items: union(a.items, b.items),
      folders: union(a.folders, b.folders),
      notes: union(a.notes, b.notes),
      timers: a.timers,
      settings: a.settings,
    });
  }

  // ---- formatting ----

  function pad2(n) {
    return (n < 10 ? "0" : "") + n;
  }

  function formatClock(date) {
    var d = toDate(date);
    var h = d.getHours();
    return (h % 12 || 12) + ":" + pad2(d.getMinutes()) + " " + (h < 12 ? "AM" : "PM");
  }

  function startOfDay(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  function dayDiff(date, now) {
    return Math.round((startOfDay(date).getTime() - startOfDay(now).getTime()) / 86400000);
  }

  /** "today 3:00 PM", "tomorrow 9:00 AM", "Fri 9:00 AM", "Dec 4, 9:00 AM". */
  function formatWhen(date, now) {
    var d = toDate(date);
    var n = toDate(now);
    var diff = dayDiff(d, n);
    var clock = formatClock(d);
    if (diff === 0) return "today " + clock;
    if (diff === 1) return "tomorrow " + clock;
    if (diff === -1) return "yesterday " + clock;
    if (diff > 1 && diff < 7) return WEEKDAYS_SHORT[d.getDay()] + " " + clock;
    var day = MONTHS[d.getMonth()].slice(0, 3) + " " + d.getDate();
    if (d.getFullYear() !== n.getFullYear()) day += ", " + d.getFullYear();
    return day + ", " + clock;
  }

  function formatMinutes(minutes) {
    var m = Math.round(Number(minutes)) || 0;
    if (m < 60) return m + " min";
    var h = Math.floor(m / 60);
    var rest = m % 60;
    return h + " hr" + (rest ? " " + rest + " min" : "");
  }

  function formatCountdown(ms) {
    var total = Math.max(0, Math.ceil(ms / 1000));
    var h = Math.floor(total / 3600);
    var m = Math.floor((total % 3600) / 60);
    var s = total % 60;
    return h ? h + ":" + pad2(m) + ":" + pad2(s) : m + ":" + pad2(s);
  }

  // ---- Shortcuts hand-off ----

  /** Written the way Shortcuts reads a date out of plain text. */
  function shortcutDate(date) {
    var d = toDate(date);
    return MONTHS[d.getMonth()] + " " + d.getDate() + ", " + d.getFullYear() + " at " + formatClock(d);
  }

  function shortcutUrl(name, text) {
    return "shortcuts://run-shortcut?name=" + encodeURIComponent(name) + "&input=text&text=" + encodeURIComponent(text);
  }

  function timerShortcutUrl(settings, minutes) {
    return shortcutUrl(normalizeSettings(settings).timerShortcut, String(Math.round(Number(minutes))));
  }

  function reminderShortcutUrl(settings, title, date) {
    var text = (cleanText(title) || "Reminder") + "\n" + shortcutDate(date);
    return shortcutUrl(normalizeSettings(settings).reminderShortcut, text);
  }

  // ---- capture parsing ----

  var HOUR_UNIT = "(?:h|hr|hrs|hour|hours)";
  var MIN_UNIT = "(?:m|min|mins|minute|minutes)";
  var RE_DUR_HM = new RegExp("^(\\d+(?:\\.\\d+)?) ?" + HOUR_UNIT + "(?: ?(?:and )?(\\d{1,2})(?: ?" + MIN_UNIT + ")?)?$");
  var RE_DUR_M = new RegExp("^(\\d+) ?" + MIN_UNIT + "$");
  var RE_TIMER_LEAD = /^(?:(?:set |start )?(?:a )?timer(?: for)? )/;
  var RE_TIMER_TAIL = / timer$/;

  var TIME_SRC = "(?:(\\d{1,2})(?::(\\d{2}))? ?(am|pm|a\\.m\\.?|p\\.m\\.?)?|(noon))";
  var DAY_SRC = "(today|tonight|tomorrow|tmrw|" + WEEKDAYS.join("|") + ")";
  var PART_SRC = "(morning|afternoon|evening|night)";
  var RE_DAY_FIRST = new RegExp("^(?:on )?" + DAY_SRC + "(?: " + PART_SRC + ")?(?: (?:at )?" + TIME_SRC + ")?$");
  var RE_TIME_FIRST = new RegExp("^(at )?" + TIME_SRC + " (?:on )?" + DAY_SRC + "(?: " + PART_SRC + ")?$");
  var RE_TIME_ONLY = new RegExp("^(at )?" + TIME_SRC + "$");

  function normalizePhrase(str) {
    return String(str || "").toLowerCase().replace(/\s+/g, " ").replace(/[.,!?;:]+$/, "").trim();
  }

  /** Minutes for a phrase that is nothing but a duration ("40m", "in 20 min", "timer 10"), else null. */
  function parseDuration(str) {
    var s = normalizePhrase(str);
    if (!s) return null;
    var timerWord = false;
    if (RE_TIMER_LEAD.test(s)) {
      timerWord = true;
      s = s.replace(RE_TIMER_LEAD, "");
    }
    if (RE_TIMER_TAIL.test(s)) {
      timerWord = true;
      s = s.replace(RE_TIMER_TAIL, "");
    }
    s = s.replace(/^(?:in|for) /, "");
    var minutes = null;
    var m = RE_DUR_HM.exec(s);
    if (m) {
      minutes = parseFloat(m[1]) * 60 + (m[2] ? parseInt(m[2], 10) : 0);
    } else if ((m = RE_DUR_M.exec(s))) {
      minutes = parseInt(m[1], 10);
    } else if (timerWord && /^\d+$/.test(s)) {
      minutes = parseInt(s, 10);
    }
    if (minutes == null) return null;
    minutes = Math.round(minutes);
    return minutes >= 1 && minutes <= MAX_TIMER_MINUTES ? minutes : null;
  }

  function readTime(hourText, minuteText, ampmText, noon) {
    if (noon) return { hour: 12, minute: 0, fixed: true };
    if (hourText == null) return null;
    var hour = parseInt(hourText, 10);
    var minute = minuteText != null ? parseInt(minuteText, 10) : 0;
    if (minute > 59) return null;
    if (ampmText) {
      if (hour < 1 || hour > 12) return null;
      var pm = ampmText.charAt(0) === "p";
      return { hour: (hour % 12) + (pm ? 12 : 0), minute: minute, fixed: true };
    }
    if (hour > 23) return null;
    if (hour === 0 || hour >= 13) return { hour: hour, minute: minute, fixed: true };
    return { hour: hour, minute: minute, fixed: false };
  }

  function at(day, hour, minute) {
    return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute, 0, 0);
  }

  function addDays(day, n) {
    return new Date(day.getFullYear(), day.getMonth(), day.getDate() + n);
  }

  /** For "at 3" with no AM/PM: the next 3 o'clock that falls in waking hours. */
  function nextWakingTime(time, now, days) {
    var best = null;
    for (var d = 0; d < days; d++) {
      var day = addDays(now, d);
      [time.hour % 12, (time.hour % 12) + 12].forEach(function (h) {
        if (h < 7) return;
        var candidate = at(day, h, time.minute);
        if (candidate.getTime() <= now.getTime()) return;
        if (!best || candidate.getTime() < best.getTime()) best = candidate;
      });
      if (best) return best;
    }
    return best;
  }

  function guessHour(time, part) {
    if (time.fixed) return time.hour;
    if (part === "morning") return time.hour % 12;
    if (part) return (time.hour % 12) + 12;
    if (time.hour === 12) return 12;
    return time.hour <= 7 ? time.hour + 12 : time.hour;
  }

  /** "buy 2 tomorrow" and "pack 15" are counts, not times: a lone number needs "at", a colon or AM/PM. */
  function isBareNumber(m) {
    return !m[1] && m[2] != null && m[3] == null && !m[4];
  }

  /** A date for a phrase that is nothing but a day and/or time, else null. Never returns a time that has passed. */
  function parseWhen(str, now) {
    var s = normalizePhrase(str);
    if (!s) return null;
    var n = toDate(now);
    var day = null;
    var part = null;
    var time = null;
    var m = RE_DAY_FIRST.exec(s);
    if (m) {
      day = m[1];
      part = m[2] || null;
      time = readTime(m[3], m[4], m[5], m[6]);
      if ((m[3] != null || m[6]) && !time) return null;
    } else if ((m = RE_TIME_FIRST.exec(s))) {
      time = readTime(m[2], m[3], m[4], m[5]);
      if (!time || isBareNumber(m)) return null;
      day = m[6];
      part = m[7] || null;
    } else if ((m = RE_TIME_ONLY.exec(s))) {
      time = readTime(m[2], m[3], m[4], m[5]);
      if (!time || isBareNumber(m)) return null;
    } else {
      return null;
    }

    var result;
    if (!day) {
      if (!time.fixed) return nextWakingTime(time, n, 2);
      result = at(n, time.hour, time.minute);
      if (result.getTime() <= n.getTime()) result = at(addDays(n, 1), time.hour, time.minute);
      return result;
    }

    if (day === "today" || day === "tonight") {
      if (part) return null;
      if (day === "today") {
        if (!time) return null;
        if (!time.fixed) {
          result = nextWakingTime(time, n, 1);
          return result;
        }
        result = at(n, time.hour, time.minute);
      } else if (!time) {
        result = at(n, TONIGHT_HOUR, 0);
      } else {
        if (time.fixed && time.hour < 12) return null;
        result = at(n, time.fixed ? time.hour : (time.hour % 12) + 12, time.minute);
      }
      return result.getTime() > n.getTime() ? result : null;
    }

    var hour = time ? guessHour(time, part) : part ? PART_HOUR[part] : DEFAULT_HOUR;
    var minute = time ? time.minute : 0;
    if (day === "tomorrow" || day === "tmrw") return at(addDays(n, 1), hour, minute);

    var delta = (WEEKDAYS.indexOf(day) - n.getDay() + 7) % 7;
    if (delta === 0) {
      result = at(n, hour, minute);
      if (time && result.getTime() > n.getTime()) return result;
      delta = 7;
    }
    return at(addDays(n, delta), hour, minute);
  }

  function tidyRest(words) {
    var text = words.join(" ");
    text = text.replace(/^remind me (?:to |about )?/i, "");
    text = text.replace(/[\s,;:–-]+$/, "");
    return cleanText(text);
  }

  /**
   * Looks for a time or a duration at the very end or very start of a line.
   * It only suggests: the caller decides whether to use `suggestion`.
   */
  function parseCapture(text, now) {
    var original = cleanText(text);
    var none = { text: original, suggestion: null };
    if (!original) return none;
    var n = toDate(now);
    var words = original.split(" ");
    var maxSpan = Math.min(6, words.length);

    function tryEdge(fromEnd, parser) {
      for (var size = maxSpan; size >= 1; size--) {
        var phrase = fromEnd ? words.slice(-size) : words.slice(0, size);
        var value = parser(phrase.join(" "));
        if (value == null) continue;
        var rest = fromEnd ? words.slice(0, words.length - size) : words.slice(size);
        return { value: value, rest: tidyRest(rest), before: fromEnd && rest.length ? rest[rest.length - 1].toLowerCase() : "" };
      }
      return null;
    }

    function whenParser(phrase) { return parseWhen(phrase, n); }

    var attempts = [
      { kind: "remind", fromEnd: true, parser: whenParser },
      { kind: "timer", fromEnd: true, parser: parseDuration },
      { kind: "remind", fromEnd: false, parser: whenParser },
      { kind: "timer", fromEnd: false, parser: parseDuration },
    ];

    for (var i = 0; i < attempts.length; i++) {
      var hit = tryEdge(attempts[i].fromEnd, attempts[i].parser);
      if (!hit) continue;
      if (attempts[i].kind === "timer") {
        return {
          text: hit.rest,
          suggestion: { kind: "timer", minutes: hit.value, label: "Start " + formatMinutes(hit.value) + " timer" },
        };
      }
      // A reminder with nothing to be reminded of is no use, and "next friday" means different days to different people.
      if (!hit.rest || hit.before === "next") continue;
      return {
        text: hit.rest,
        suggestion: { kind: "remind", at: hit.value.toISOString(), label: "Remind " + formatWhen(hit.value, n) },
      };
    }
    return none;
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    VERSION: VERSION,
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    PRIORITIES: PRIORITIES,
    NOTE_COLORS: NOTE_COLORS,
    FOLDER_COLORS: FOLDER_COLORS,
    cleanFolderColor: cleanFolderColor,
    uid: uid,
    cleanText: cleanText,
    cleanNote: cleanNote,
    splitLines: splitLines,
    emptyState: emptyState,
    normalizeState: normalizeState,
    findItem: findItem,
    findList: findList,
    addItem: addItem,
    updateItemText: updateItemText,
    toggleItem: toggleItem,
    setReminder: setReminder,
    clearReminder: clearReminder,
    moveItem: moveItem,
    setPriority: setPriority,
    matrixFilter: matrixFilter,
    matrixCategories: matrixCategories,
    matrixEntries: matrixEntries,
    matrixItems: matrixItems,
    openCount: openCount,
    takeItems: takeItems,
    restoreItems: restoreItems,
    visibleItems: visibleItems,
    listProgress: listProgress,
    addList: addList,
    renameList: renameList,
    removeList: removeList,
    restoreList: restoreList,
    duplicateList: duplicateList,
    uncheckAll: uncheckAll,
    recheck: recheck,
    setListExpanded: setListExpanded,
    setAllListsExpanded: setAllListsExpanded,
    activeLists: activeLists,
    archivedLists: archivedLists,
    isFullyChecked: isFullyChecked,
    archiveList: archiveList,
    unarchiveList: unarchiveList,
    previousLists: previousLists,
    listItems: listItems,
    grabItems: grabItems,
    TODO_FOLDER_ID: TODO_FOLDER_ID,
    isTodoName: isTodoName,
    findNote: findNote,
    findFolder: findFolder,
    addNote: addNote,
    updateNote: updateNote,
    moveNote: moveNote,
    reorderNote: reorderNote,
    nudgeNote: nudgeNote,
    sortedNotes: sortedNotes,
    takeNote: takeNote,
    restoreNote: restoreNote,
    notesIn: notesIn,
    closeNote: closeNote,
    setCloseNote: setCloseNote,
    reopenNote: reopenNote,
    closeNotes: closeNotes,
    reopenNotes: reopenNotes,
    takeNotes: takeNotes,
    restoreNotes: restoreNotes,
    moveNotes: moveNotes,
    restoreNotePositions: restoreNotePositions,
    setNotePriority: setNotePriority,
    todoNotes: todoNotes,
    addFolder: addFolder,
    renameFolder: renameFolder,
    setFolderColor: setFolderColor,
    setFolderCollapsed: setFolderCollapsed,
    setAllFoldersCollapsed: setAllFoldersCollapsed,
    removeFolder: removeFolder,
    restoreFolder: restoreFolder,
    addTimer: addTimer,
    removeTimer: removeTimer,
    timerLeftMs: timerLeftMs,
    sortedTimers: sortedTimers,
    dueItems: dueItems,
    updateSettings: updateSettings,
    mergeState: mergeState,
    formatClock: formatClock,
    formatWhen: formatWhen,
    formatMinutes: formatMinutes,
    formatCountdown: formatCountdown,
    shortcutDate: shortcutDate,
    shortcutUrl: shortcutUrl,
    timerShortcutUrl: timerShortcutUrl,
    reminderShortcutUrl: reminderShortcutUrl,
    parseDuration: parseDuration,
    parseWhen: parseWhen,
    parseCapture: parseCapture,
  };
});
