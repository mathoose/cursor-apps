(function () {
  "use strict";

  var L = window.JotLogic;
  var APP_ID = "jot";
  var TIMER_PRESETS = [5, 10, 15, 25, 45, 60];
  var ICONS = {
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 21h4"/>',
    timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 2M9.5 2.5h5"/>',
    chevron: '<path d="M9 6l6 6-6 6"/>',
    folder: '<path d="M3 7.5a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    more: '<path d="M5 12h.01M12 12h.01M19 12h.01"/>',
  };
  var COLOR_NAMES = { yellow: "Yellow", pink: "Pink", blue: "Blue", green: "Green", orange: "Orange", purple: "Purple" };
  // The four boxes of the matrix, in the order and wording of the Focus app.
  var QUADRANTS = [
    { priority: 3, label: "High", title: "Do first" },
    { priority: 2, label: "Medium", title: "Schedule" },
    { priority: 1, label: "Low", title: "When you can" },
    { priority: 0, label: "None", title: "Someday" },
  ];
  var HOLD_MS = 320;
  var HOLD_SLOP = 10;
  var MOUSE_SLOP = 6;

  var state = load();
  var ui = {
    view: "notes",
    closedOpen: {},
    todoCollapsed: false,
    listId: null,
    showDone: {},
    fresh: {},
    sheetItemId: null,
    sheetPickTime: false,
    sheetOtherTimer: false,
    sheetNoteId: null,
    sheetFolderId: null,
    closePromptId: null,
    newFolder: false,
    prevOpen: {},
    pendingNoteId: null,
    alertKey: "",
    selectMode: false,
    selected: {},
    addFolderId: null,
    addListId: null,
  };
  var drag = { active: false, pending: null, quietUntil: 0 };
  var toastTimer = null;
  var captures = {};

  // ---- DOM helpers ----

  function $(id) {
    return document.getElementById(id);
  }

  function h(tag, attrs, children) {
    var el = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === "text") el.textContent = v;
      else if (k === "class") el.className = v;
      else el.setAttribute(k, v === true ? "" : v);
    });
    (children || []).forEach(function (c) {
      if (c) el.appendChild(c);
    });
    return el;
  }

  function icon(name) {
    var holder = document.createElement("span");
    holder.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[name] + "</svg>";
    return holder.firstChild;
  }

  function clear(el) {
    while (el.firstChild) el.removeChild(el.firstChild);
  }

  function plural(n, word) {
    if (n === 1) return n + " " + word;
    return n + " " + (/y$/.test(word) ? word.slice(0, -1) + "ies" : word + "s");
  }

  /** "2 lines, 1 list and 3 stickies", leaving out whatever there is none of. */
  function countList(parts) {
    var shown = parts.filter(function (p) { return p[0] > 0; }).map(function (p) { return plural(p[0], p[1]); });
    if (shown.length < 2) return shown.join("");
    return shown.slice(0, -1).join(", ") + " and " + shown[shown.length - 1];
  }

  // ---- storage ----

  function load() {
    var raw = null;
    try { raw = localStorage.getItem(L.STORAGE_KEY); } catch (e) {}
    if (raw) {
      try { return L.normalizeState(JSON.parse(raw)); } catch (e) {
        // Never let unreadable data be overwritten by an empty state: stash the
        // raw copy aside first, then fall through to any recovery copy.
        try { localStorage.setItem(L.STORAGE_KEY + "-unreadable", raw); } catch (e2) {}
      }
    }
    var recoveryKeys = [L.STORAGE_KEY + "-backup", "jot-backup", "jot-v1-backup"];
    for (var i = 0; i < recoveryKeys.length; i++) {
      try {
        var rec = localStorage.getItem(recoveryKeys[i]);
        if (rec) return L.normalizeState(JSON.parse(rec));
      } catch (e) {}
    }
    return L.emptyState();
  }

  function save() {
    try {
      localStorage.setItem(L.STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      toast("Couldn’t save on this phone. Storage is full or turned off.");
      return false;
    }
  }

  function commit(next) {
    if (next === state) return false;
    state = next;
    save();
    render();
    return true;
  }

  // ---- toast ----

  function hideToast() {
    clearTimeout(toastTimer);
    $("toast").hidden = true;
  }

  function toast(message, opts) {
    var el = $("toast");
    clear(el);
    el.appendChild(h("span", { text: message }));
    if (opts && opts.action) {
      var btn = h("button", { type: "button", class: "toast-action", text: opts.action });
      btn.addEventListener("click", function () {
        hideToast();
        opts.onAction();
      });
      el.appendChild(btn);
    }
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, opts && opts.action ? 8000 : 2800);
  }

  // ---- alerts: timers, reminders, Shortcuts ----

  function handOff(url) {
    window.location.href = url;
  }

  function startTimer(minutes, label) {
    var handed = state.settings.timerReady;
    var next = L.addTimer(state, { minutes: minutes, label: label, now: new Date(), handedOff: handed });
    if (next === state) {
      toast("Timers run from 1 minute to 24 hours");
      return;
    }
    commit(next);
    var name = L.formatMinutes(next.timers[0].minutes) + " timer";
    if (handed) {
      toast(name + " started. Opening Clock…");
      handOff(L.timerShortcutUrl(state.settings, next.timers[0].minutes));
    } else {
      toast(name + " started");
    }
  }

  function afterReminderSet(text, when, handed, replacedApple) {
    var label = L.formatWhen(when, new Date());
    if (handed) {
      toast("Reminder set for " + label + "." + (replacedApple ? " The earlier one is still in Reminders." : ""));
      handOff(L.reminderShortcutUrl(state.settings, text, when));
      return;
    }
    toast("Remind " + label + ". Only shows while Jot is open.", { action: "Set up", onAction: openSettings });
  }

  function addReminderLine(text, when, listId) {
    var id = L.uid("i");
    var handed = state.settings.reminderReady;
    ui.fresh[id] = true;
    commit(L.addItem(state, { id: id, text: text, listId: listId, now: new Date(), remindAt: when, handedOff: handed }));
    afterReminderSet(text, when, handed, false);
  }

  function setItemReminder(id, when) {
    var before = L.findItem(state, id);
    if (!before) return;
    var date = new Date(when);
    if (isNaN(date.getTime()) || date.getTime() <= Date.now()) {
      toast("Pick a time that hasn’t passed");
      return;
    }
    var handed = state.settings.reminderReady;
    var replacedApple = before.handedOff && !!before.remindAt;
    commit(L.setReminder(state, id, date, handed));
    closeSheets();
    afterReminderSet(before.text, date, handed, replacedApple);
  }

  function alertKey(now) {
    var keys = [];
    state.timers.forEach(function (t) {
      if (L.timerLeftMs(t, now) <= 0) keys.push("t:" + t.id);
    });
    L.dueItems(state, now).forEach(function (it) {
      keys.push("i:" + it.id);
    });
    return keys.join("\n");
  }

  function tick() {
    if (drag.active) return;
    var now = new Date();
    var key = alertKey(now);
    if (key !== ui.alertKey) {
      var before = ui.alertKey ? ui.alertKey.split("\n") : [];
      var fresh = key ? key.split("\n").filter(function (k) { return before.indexOf(k) < 0; }) : [];
      render();
      if (fresh.length) announce(fresh[0]);
      return;
    }
    Array.prototype.forEach.call(document.querySelectorAll("[data-countdown]"), function (node) {
      var id = node.getAttribute("data-countdown");
      var timer = state.timers.filter(function (t) { return t.id === id; })[0];
      if (timer) node.textContent = L.formatCountdown(L.timerLeftMs(timer, now)) + " left";
    });
  }

  function announce(key) {
    var id = key.slice(2);
    if (key.charAt(0) === "t") {
      var timer = state.timers.filter(function (t) { return t.id === id; })[0];
      if (timer) toast("Time’s up: " + (timer.label || L.formatMinutes(timer.minutes) + " timer"));
      return;
    }
    var item = L.findItem(state, id);
    if (item) toast("Due now: " + item.text);
  }

  // ---- rendering ----

  function scopeKey(listId) {
    return listId || "uncategorized";
  }

  /** Done lines stay in view on a list (you want to see what is packed). */
  function doneShown(listId) {
    var key = scopeKey(listId);
    return key in ui.showDone ? ui.showDone[key] : !!listId;
  }

  function reminderMeta(item, now) {
    if (!item.remindAt || item.done) return null;
    var when = new Date(item.remindAt);
    var label = L.formatWhen(when, now);
    if (when.getTime() <= now.getTime()) return { text: "Due " + label, due: true };
    if (item.handedOff) return { text: "Reminder set for " + label, due: false };
    return { text: "Remind " + label + " · only while Jot is open", due: false };
  }

  function checkButton(item) {
    return h("button", {
      type: "button",
      class: "check",
      role: "checkbox",
      "aria-checked": String(item.done),
      "aria-label": (item.done ? "Uncheck: " : "Check off: ") + item.text,
      "data-act": "toggle",
    }, [h("span", { class: "check-ring" }, [icon("check")])]);
  }

  function itemRow(item, now) {
    var meta = reminderMeta(item, now);
    var cls = "item p" + item.priority + (item.done ? " done" : "") + (meta && meta.due ? " due" : "") + (ui.fresh[item.id] ? " fresh" : "");
    return h("div", { class: cls, "data-id": item.id }, [
      checkButton(item),
      h("button", { type: "button", class: "item-body", "data-act": "open" }, [
        h("span", { class: "item-text", text: item.text }),
        meta && h("span", { class: "item-meta", text: meta.text }),
      ]),
    ]);
  }

  /** `inline` is a list shown folded open on the Lists tab, where there is no box to type in. */
  function renderItems(container, listId, inline) {
    var now = new Date();
    var v = L.visibleItems(state, listId);
    clear(container);
    if (!v.open.length && !v.done.length) {
      var how = "Type a thought above and hit return. Sort it later, or never.";
      if (inline) how = "Tap its name to open it and add lines.";
      else if (listId) how = "Type above and hit return. Paste a few lines to add them all at once.";
      container.appendChild(h("div", { class: "empty" }, [
        h("strong", { text: listId ? "Nothing on this list yet" : "Nothing here yet" }),
        h("span", { text: how }),
      ]));
      return;
    }
    if (!v.open.length) {
      container.appendChild(h("div", { class: "empty" }, [h("strong", { text: listId ? "Everything is checked" : "All clear" })]));
    }
    v.open.forEach(function (item) {
      container.appendChild(itemRow(item, now));
    });
    if (!v.done.length) return;
    var shown = doneShown(listId);
    container.appendChild(h("div", { class: "done-head" }, [
      h("button", { type: "button", class: "done-toggle", "data-act": "done-toggle", "aria-expanded": String(shown) }, [
        icon("chevron"),
        h("span", { text: "Done · " + v.done.length }),
      ]),
      shown && h("button", { type: "button", class: "done-clear link", "data-act": "clear-done", text: "Clear done" }),
    ]));
    if (!shown) return;
    v.done.forEach(function (item) {
      container.appendChild(itemRow(item, now));
    });
  }

  // v16: + on a group row targets the bottom add box at that group.
  function groupAddBtn(kind, id, name) {
    var on = kind === "folder" ? ui.addFolderId === id : ui.addListId === id;
    return h("button", { type: "button", class: "group-add" + (on ? " on" : ""), "data-act": "group-add",
      "data-kind": kind, "data-target": id, "aria-pressed": String(on),
      "aria-label": (on ? "Stop adding to " : "Add to ") + name, text: on ? "✓" : "+" });
  }
  function renderAddTargets() {
    var folder = ui.addFolderId === L.TODO_FOLDER_ID ? { name: "To do" } : L.findFolder(state, ui.addFolderId);
    if (ui.addFolderId && !folder) ui.addFolderId = null;
    var list = L.findList(state, ui.addListId);
    if (ui.addListId && (!list || list.archivedAt)) { ui.addListId = null; list = null; }
    var chip = $("noteTargetChip");
    chip.hidden = !folder;
    if (folder) chip.textContent = "✓ Add to " + folder.name + " ✕";
    $("noteInput").placeholder = folder ? "Add to " + folder.name + "…" : "New sticky…";
    var lchip = $("listTargetChip");
    lchip.hidden = !list;
    if (list) lchip.textContent = "✓ Add to " + list.name + " ✕";
    $("newListInput").placeholder = list ? "Add to " + list.name + "…" : "Name a new list…";
  }

  function renderNow() {
    var area = $("nowArea");
    var now = new Date();
    var timers = L.sortedTimers(state);
    var due = L.dueItems(state, now);
    clear(area);
    area.hidden = !timers.length && !due.length;
    if (area.hidden) return;

    timers.forEach(function (t) {
      var left = L.timerLeftMs(t, now);
      var finished = left <= 0;
      area.appendChild(h("div", { class: "now-row" + (finished ? " alert" : "") }, [
        h("span", { class: "now-icon" }, [icon("timer")]),
        h("div", { class: "now-text" }, [
          h("strong", { text: t.label || L.formatMinutes(t.minutes) + " timer" }),
          finished
            ? h("span", { class: "now-sub", text: "Time’s up · " + L.formatMinutes(t.minutes) })
            : h("span", { class: "now-sub", "data-countdown": t.id, text: L.formatCountdown(left) + " left" }),
        ]),
        h("button", { type: "button", class: "now-btn", "data-act": "timer-stop", "data-timer": t.id, text: finished ? "Dismiss" : "Stop" }),
      ]));
    });

    due.forEach(function (item) {
      area.appendChild(h("div", { class: "now-row alert", "data-id": item.id }, [
        checkButton(item),
        h("button", { type: "button", class: "now-text", "data-act": "open" }, [
          h("strong", { text: item.text }),
          h("span", { class: "now-sub", text: "Due " + L.formatWhen(item.remindAt, now) }),
        ]),
        h("button", { type: "button", class: "now-btn", "data-act": "due-clear", text: "Clear" }),
      ]));
    });

    var hereTimers = timers.filter(function (t) { return !t.handedOff; }).length;
    var hereDue = due.filter(function (it) { return !it.handedOff; }).length;
    if (hereTimers || hereDue) {
      var all = hereTimers + hereDue === timers.length + due.length;
      var needsSetup = (hereTimers && !state.settings.timerReady) || (hereDue && !state.settings.reminderReady);
      area.appendChild(h("p", { class: "now-note" }, [
        h("span", { text: (all ? "These only show" : "Some of these only show") + " while Jot is open. " }),
        needsSetup && h("button", { type: "button", class: "link", "data-act": "setup", text: "Set up alerts" }),
      ]));
    }
  }

  function progressText(p) {
    if (!p.total) return "Empty";
    return p.done + " of " + p.total + " checked";
  }

  function shortDate(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return months[d.getMonth()] + " " + d.getDate();
  }

  /**
   * One thin collapsed dropdown row for a previous/archived list.
   * With targetId, expanded lines get a + to grab a copy into that list;
   * in the Archived section the row offers Unarchive/Delete instead.
   */
  function previousRow(list, targetId, archivedSection) {
    var items = L.listItems(state, list.id);
    var open = !!ui.prevOpen[list.id];
    var when = list.archivedAt ? shortDate(list.archivedAt) : shortDate(list.createdAt);
    var meta = [when, plural(items.length, "line")].filter(Boolean).join(" · ");
    var kids = [
      h("button", {
        type: "button", class: "prev-head", "data-act": "prev-toggle", "data-list": list.id,
        "aria-expanded": String(open),
        "aria-label": (open ? "Collapse " : "Expand ") + list.name,
      }, [
        icon("chevron"),
        h("span", { class: "prev-name", text: list.name }),
        h("span", { class: "prev-meta", text: meta }),
      ]),
    ];
    if (open) {
      var have = {};
      if (targetId) L.listItems(state, targetId).forEach(function (it) { have[it.text.toLowerCase()] = true; });
      var lines = h("div", { class: "prev-lines" });
      if (!items.length) lines.appendChild(h("p", { class: "prev-empty", text: "No lines on this list." }));
      items.forEach(function (it) {
        var already = targetId && have[it.text.toLowerCase()];
        lines.appendChild(h("div", { class: "prev-line" + (it.done ? " done" : "") }, [
          h("span", { class: "prev-line-text", text: it.text }),
          targetId ? h("button", {
            type: "button", class: "grab-btn", "data-act": "grab-item", "data-item": it.id,
            "aria-label": already ? it.text + " is already on this list" : "Grab " + it.text,
            text: already ? "✓" : "+",
          }) : null,
        ]));
      });
      if (targetId && items.length) {
        lines.appendChild(h("button", {
          type: "button", class: "grab-all", "data-act": "grab-all", "data-list": list.id,
          text: "Grab all " + items.length,
        }));
      }
      if (archivedSection) {
        lines.appendChild(h("div", { class: "prev-actions" }, [
          h("button", { type: "button", class: "prev-action", "data-act": "unarchive-list", "data-list": list.id, text: "Unarchive" }),
          h("button", { type: "button", class: "prev-action danger-text", "data-act": "delete-archived", "data-list": list.id, text: "Delete" }),
        ]));
      }
      kids.push(lines);
    }
    var searchText = (list.name + " " + items.map(function (it) { return it.text; }).join(" ")).toLowerCase();
    return h("div", { class: "prev-row" + (open ? " open" : ""), "data-prev": list.id, "data-search": searchText }, kids);
  }

  /** Thin previous-list dropdowns under the open list: grab lines into it. */
  function renderPreviousLists(targetId) {
    var box = $("previousLists");
    clear(box);
    var prev = L.previousLists(state, targetId);
    if (!prev.length) return;
    box.appendChild(h("div", { class: "section-head prev-section-head" }, [
      h("h2", { class: "section-title", text: "Previous lists" }),
      h("span", { class: "section-hint", text: "tap + to grab a line" }),
    ]));
    if (prev.length > 6) {
      box.appendChild(h("input", {
        type: "search", id: "prevSearch", class: "prev-search",
        placeholder: "Search previous lists…", "aria-label": "Search previous lists",
        autocomplete: "off",
      }));
    }
    var rows = h("div", { class: "prev-rows" });
    prev.forEach(function (list) { rows.appendChild(previousRow(list, targetId, false)); });
    box.appendChild(rows);
  }

  function renderListCards() {
    var box = $("listCards");
    clear(box);
    var active = L.activeLists(state);
    var archived = L.archivedLists(state);
    if (!active.length && !archived.length) {
      box.appendChild(h("div", { class: "empty" }, [
        h("strong", { text: "No lists yet" }),
        h("span", { text: "Name one above: Beach trip, Costco, Weekend bag." }),
      ]));
      return;
    }
    if (active.length > 1) {
      var allOpen = active.every(function (l) { return l.expanded; });
      box.appendChild(h("div", { class: "lists-tools" }, [
        h("button", { type: "button", class: "link", "data-act": "lists-toggle-all", "data-open": String(!allOpen), text: allOpen ? "Collapse all" : "Expand all" }),
      ]));
    }
    active.forEach(function (list) {
      var p = L.listProgress(state, list.id);
      var fully = L.isFullyChecked(state, list.id);
      var meter = null;
      if (p.total) {
        meter = h("span", { class: "meter" }, [h("i")]);
        meter.firstChild.style.width = Math.round((p.done / p.total) * 100) + "%";
      }
      var lines = null;
      if (list.expanded) {
        lines = h("div", { class: "list-card-lines" });
        renderItems(lines, list.id, true);
      }
      box.appendChild(h("div", { class: "list-card" + (list.expanded ? " open" : "") + (fully ? " fully-checked" : ""), "data-scope": list.id }, [
        h("div", { class: "list-card-head" }, [
          h("button", {
            type: "button",
            class: "list-card-toggle",
            "data-act": "list-toggle",
            "data-list": list.id,
            "aria-expanded": String(list.expanded),
            "aria-label": (list.expanded ? "Hide the lines of " : "Show the lines of ") + list.name,
          }, [icon("chevron")]),
          h("button", { type: "button", class: "list-card-main", "data-act": "open-list", "data-list": list.id }, [
            h("strong", { text: list.name }),
            h("span", { text: progressText(p) }),
            meter,
          ]),
          groupAddBtn("list", list.id, list.name),
          fully ? h("button", {
            type: "button", class: "archive-square", "data-act": "archive-list", "data-list": list.id,
            "aria-label": "Archive " + list.name,
          }, [h("span", { class: "archive-glyph", text: "▣" }), h("span", { text: "Archive" })]) : null,
        ]),
        lines,
      ]));
    });
    if (archived.length) {
      box.appendChild(h("div", { class: "section-head prev-section-head" }, [
        h("h2", { class: "section-title", text: "Archived" }),
        h("span", { class: "section-hint", text: plural(archived.length, "list") + " · grab lines from a new list" }),
      ]));
      var rows = h("div", { class: "prev-rows" });
      archived.forEach(function (list) { rows.appendChild(previousRow(list, null, true)); });
      box.appendChild(rows);
    }
  }

  // ---- matrix ----

  function matrixCard(entry) {
    var isNote = entry.kind === "note";
    var attrs = { class: "mcard" + (isNote ? " mcard-note" : ""), "data-drag": entry.kind };
    if (isNote) attrs["data-note"] = entry.id; else attrs["data-id"] = entry.id;
    return h("div", attrs, [
      h("button", {
        type: "button",
        class: "mcheck",
        role: "checkbox",
        "aria-checked": "false",
        "aria-label": (isNote ? "Close out: " : "Check off: ") + entry.text,
        "data-act": isNote ? "close-note" : "toggle",
        "data-note": isNote ? entry.id : null,
      }, [h("span", { class: "check-ring" }, [icon("check")])]),
      h("button", {
        type: "button", class: "mcard-body",
        "data-act": isNote ? "open-note" : "open",
        "data-note": isNote ? entry.id : null,
      }, [
        h("span", { class: "mcard-text", text: entry.text }),
        h("span", { class: "mcard-meta" }, [
          isNote ? h("span", { class: "mcard-dot sticky-" + entry.color }) : null,
          h("span", { text: entry.categoryName }),
        ]),
      ]),
    ]);
  }

  function renderMatrix() {
    var filter = L.matrixFilter(state, state.settings.matrixFilter);
    var filters = $("matrixFilters");
    clear(filters);
    L.matrixCategories(state).forEach(function (f) {
      var n = L.openCount(state, f.id);
      filters.appendChild(h("button", {
        type: "button",
        class: "chip quiet filter-chip",
        "data-act": "matrix-filter",
        "data-filter": f.id,
        "aria-pressed": String(filter === f.id),
      }, [f.color ? h("span", { class: "mcard-dot sticky-" + f.color }) : null, h("span", { text: f.name }), n ? h("span", { class: "filter-count", text: String(n) }) : null]));
    });

    var groups = L.matrixEntries(state, filter);
    var grid = $("matrixGrid");
    clear(grid);
    QUADRANTS.forEach(function (q) {
      var items = groups[q.priority];
      var lines = h("div", { class: "quadrant-lines" });
      if (!items.length) lines.appendChild(h("p", { class: "quadrant-empty", text: "Empty" }));
      items.forEach(function (item) {
        lines.appendChild(matrixCard(item));
      });
      grid.appendChild(h("section", { class: "quadrant q" + q.priority, "data-drop": "q:" + q.priority, "aria-label": q.label + " importance" }, [
        h("div", { class: "quadrant-head" }, [
          h("span", { class: "quadrant-label", text: q.label }),
          items.length ? h("span", { class: "quadrant-count", text: String(items.length) }) : null,
        ]),
        h("strong", { class: "quadrant-title", text: q.title }),
        lines,
      ]));
    });
    $("matrixHint").hidden = !L.openCount(state, filter);
  }

  function setImportance(id, priority, kind) {
    var isNote = kind === "note";
    var found = isNote ? L.findNote(state, id) : L.findItem(state, id);
    if (!found) return;
    var before = found.priority || 0;
    var apply = function (p) {
      return isNote ? L.setNotePriority(state, id, p, new Date()) : L.setPriority(state, id, p);
    };
    if (apply(priority) === state) return;
    commit(apply(priority));
    var q = QUADRANTS.filter(function (x) { return x.priority === priority; })[0];
    toast("Moved to " + q.label + " · " + q.title, {
      action: "Undo",
      onAction: function () { commit(apply(before)); },
    });
  }

  // ---- stickies and folders ----

  // One consistent text size for every post-it (v8).
  function stickyFitClass() { return ""; }

  function stickyCard(note) {
    var selected = ui.selectMode && !!ui.selected[note.id];
    return h("div", {
      class: "sticky sticky-" + note.color + (ui.fresh[note.id] ? " fresh" : "") + (selected ? " selected" : ""),
      "data-note": note.id,
      "data-drag": "note",
    }, [
      h("button", { type: "button", class: "sticky-main", "data-act": "open-note", "data-note": note.id,
        "aria-label": ui.selectMode ? (selected ? "Deselect sticky" : "Select sticky") : "Open sticky",
        "aria-pressed": ui.selectMode ? String(selected) : null }, [
        h("span", { class: "sticky-text " + stickyFitClass(note.text), text: note.text }),
        note.priority ? h("span", { class: "sticky-pri", text: "!".repeat(note.priority) }) : null,
      ]),
      selected ? h("span", { class: "select-badge", "aria-hidden": "true", text: "✓" }) : null,
    ]);
  }

  function stickyGrid(notes, folderId) {
    var grid = h("div", { class: "sticky-grid", "data-grid-folder": folderId || "" });
    notes.forEach(function (note) { grid.appendChild(stickyCard(note)); });
    return grid;
  }

  function closedDropdown(key, notes) {
    if (!notes.length) return null;
    var open = !!ui.closedOpen[key];
    var wrap = h("div", { class: "closed-wrap" }, [
      h("button", { type: "button", class: "closed-toggle", "data-act": "closed-toggle", "data-key": key, "aria-expanded": String(open) }, [
        h("span", { text: (open ? "▾ " : "▸ ") + "Closed" }),
        h("span", { class: "folder-count", text: String(notes.length) }),
      ]),
    ]);
    if (open) {
      var list = h("div", { class: "closed-list" });
      notes.forEach(function (note) {
        var meta = note.closeNote ? "✎ " + note.closeNote + (note.closedAt ? " · " + shortDate(note.closedAt) : "") : (note.closedAt ? "Closed " + shortDate(note.closedAt) : "");
        list.appendChild(h("div", { class: "closed-row sticky-" + note.color }, [
          h("button", { type: "button", class: "closed-text", "data-act": "open-note", "data-note": note.id }, [
            h("span", { class: "closed-title", text: note.text }),
            meta ? h("span", { class: "closed-note", text: meta }) : null,
          ]),
          h("button", { type: "button", class: "closed-btn", "data-act": "reopen-note", "data-note": note.id, "aria-label": "Reopen sticky", text: "↩" }),
          h("button", { type: "button", class: "closed-btn", "data-act": "delete-note", "data-note": note.id, "aria-label": "Delete sticky", text: "✕" }),
        ]));
      });
      wrap.appendChild(list);
    }
    return wrap;
  }

  function categorySection(id, name, collapsed, isTodo, color) {
    var openNotes = isTodo ? L.todoNotes(state) : L.notesIn(state, id, false);
    var closed = L.notesIn(state, id, true);
    var open = !collapsed;
    var children = [
      h("div", { class: "folder-head" }, [
        h("button", { type: "button", class: "folder-toggle", "data-act": "folder-toggle", "aria-expanded": String(open) }, [
          icon("chevron"), icon("folder"),
          h("span", { class: "folder-name", text: name }),
          open && !openNotes.length ? h("span", { class: "folder-empty-inline", text: "Empty. Drag a sticky here." }) : null,
          isTodo ? h("span", { class: "todo-tag", text: "TO DO" }) : null,
          h("span", { class: "folder-count", text: String(openNotes.length), "aria-label": plural(openNotes.length, "open sticky") }),
        ]),
        groupAddBtn("folder", id, name),
        isTodo ? null : h("button", { type: "button", class: "folder-more", "data-act": "folder-edit", "aria-label": "Rename, color or delete " + name }, [icon("more")]),
      ]),
    ];
    if (open) {
      if (openNotes.length) children.push(stickyGrid(openNotes, id));
      children.push(closedDropdown(id || "loose", closed));
    }
    return h("div", { class: "folder" + (open ? " open" : "") + (isTodo ? " folder-todo" : "") + (!isTodo && color ? " folder-color folder-color-" + color : ""), "data-folder": id, "data-drop": "folder:" + id }, children);
  }

  function shortDate(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric" }) + (d.getFullYear() !== new Date().getFullYear() ? " " + d.getFullYear() : "");
  }

  // Every close-out path offers an optional note first (v9). One tap on
  // "Close out" still closes fast; the note field is prominent, not autofocused.
  function openClosePrompt(noteId) {
    var note = L.findNote(state, noteId);
    if (!note || note.closedAt) return;
    ui.closePromptId = noteId;
    var body = $("closeSheetBody");
    clear(body);
    body.appendChild(h("div", { class: "sheet-handle" }));
    body.appendChild(h("p", { class: "close-prompt-title", text: "Close out" }));
    body.appendChild(h("p", { class: "close-prompt-sticky sticky-" + note.color, text: note.text }));
    body.appendChild(h("label", { class: "sheet-label first", for: "closeNoteInput", text: "Leave a note (optional)" }));
    var field = h("textarea", { id: "closeNoteInput", rows: "3", maxlength: "4000", placeholder: "Leave a note (optional)…", "aria-label": "Leave a note (optional)" });
    body.appendChild(field);
    body.appendChild(h("button", { type: "button", class: "btn btn-primary", "data-close-prompt": "with-note", text: "✓ Close out" }));
    body.appendChild(h("div", { class: "row-btns" }, [
      h("button", { type: "button", class: "btn btn-secondary", "data-close-prompt": "without-note", text: "Close without note" }),
      h("button", { type: "button", class: "btn btn-quiet", "data-close-prompt": "cancel", text: "Cancel" }),
    ]));
    showSheet("closeSheet");
  }

  function doClose(noteId, noteText) {
    commit(L.closeNote(state, noteId, new Date(), noteText));
    toast(noteText ? "Closed out · note saved" : "Closed out", { action: "Undo", onAction: function () { commit(L.reopenNote(state, noteId, new Date())); } });
  }

  function onClosePromptClick(e) {
    var el = e.target.closest("[data-close-prompt]");
    if (!el) return;
    var noteId = ui.closePromptId;
    var mode = el.getAttribute("data-close-prompt");
    var field = $("closeNoteInput");
    var text = mode === "with-note" && field ? field.value : "";
    closeSheets();
    if (mode === "cancel" || !noteId) return;
    doClose(noteId, text);
  }

  function renderNotes() {
    var loose = L.notesIn(state, null, false);
    var looseClosed = L.notesIn(state, null, true);
    var box = $("looseNotes");
    clear(box);
    if (!loose.length && !looseClosed.length) {
      // No standalone caption row: the hint rides in the Categories header.
    } else {
      if (loose.length) box.appendChild(stickyGrid(loose, null));
      var looseClosedEl = closedDropdown("loose", looseClosed);
      if (looseClosedEl) box.appendChild(looseClosedEl);
    }
    $("newFolderForm").hidden = !ui.newFolder;
    $("newFolderBtn").setAttribute("aria-expanded", String(ui.newFolder));
    $("newFolderBtn").textContent = ui.newFolder ? "Cancel" : "New category";
    var anyCatOpen = !ui.todoCollapsed || state.folders.some(function (f) { return !f.collapsed; });
    $("collapseAllBtn").textContent = anyCatOpen ? "Collapse all" : "Expand all";
    $("collapseAllBtn").setAttribute("aria-expanded", String(anyCatOpen));
    $("newFolderInput").placeholder = ui.pendingNoteId ? "Name its new category…" : "Name a new category…";
    $("boardHint").textContent = !loose.length && !looseClosed.length
      ? (state.notes.length ? "Board clear · new land here" : "No stickies yet")
      : ui.selectMode ? "Tap stickies to select" : "Hold + drag · tap to open";
    var list = $("folderList");
    clear(list);
    list.appendChild(categorySection(L.TODO_FOLDER_ID, "To do", ui.todoCollapsed, true));
    state.folders.forEach(function (folder) {
      list.appendChild(categorySection(folder.id, folder.name, folder.collapsed, false, L.cleanFolderColor(folder.color)));
    });
  }

  function renderTodo() {
    var box = $("todoItems");
    clear(box);
    var notes = L.todoNotes(state);
    if (!notes.length) {
      box.appendChild(h("div", { class: "empty" }, [h("strong", { text: "To do clear" }), h("span", { text: "Drag one in on Board, or add above." })]));
    }
    notes.forEach(function (note) {
      var selected = ui.selectMode && !!ui.selected[note.id];
      box.appendChild(h("div", { class: "todo-row" + (selected ? " selected" : "") }, [
        h("button", { type: "button", class: "todo-check" + (selected ? " select-badge-inline" : ""), "data-act": "close-note", "data-note": note.id, "aria-label": ui.selectMode ? (selected ? "Deselect" : "Select") : "Close out", "aria-pressed": ui.selectMode ? String(selected) : null, text: ui.selectMode ? (selected ? "✓" : "○") : "✓" }),
        h("button", { type: "button", class: "todo-text", "data-act": "open-note", "data-note": note.id }, [
          h("span", { class: "todo-dot sticky-" + note.color }),
          h("span", { text: note.text }),
        ]),
        h("button", { type: "button", class: "todo-pri pri-" + (note.priority || 0), "data-act": "todo-priority", "data-note": note.id, "aria-label": "Priority", text: note.priority ? "!".repeat(note.priority) : "!" }),
      ]));
    });
    var closedBox = $("todoClosed");
    clear(closedBox);
    var todoClosedEl = closedDropdown(L.TODO_FOLDER_ID, L.notesIn(state, L.TODO_FOLDER_ID, true));
    if (todoClosedEl) closedBox.appendChild(todoClosedEl);
  }

  function renderListDetail() {
    var list = L.findList(state, ui.listId);
    var p = L.listProgress(state, list.id);
    var nameInput = $("listName");
    if (document.activeElement !== nameInput) nameInput.value = list.name;
    $("listInput").placeholder = "Add to " + list.name + "…";
    $("listProgress").textContent = p.total ? progressText(p) : "";
    $("uncheckAllBtn").disabled = !p.done;
    $("archiveListBtn").textContent = list.archivedAt ? "Unarchive" : "Archive";
    $("archiveListBtn").classList.toggle("archive-ready", L.isFullyChecked(state, list.id));
    renderItems($("listItems"), list.id);
    renderPreviousLists(list.id);
  }

  function render() {
    // Redrawing would pull the sticky out from under the finger that is dragging it.
    if (drag.active) {
      drag.stale = true;
      return;
    }
    // Inbox tab removed in v10: a saved/legacy inbox view lands on Board.
    if (["notes", "todo", "lists", "list", "matrix"].indexOf(ui.view) < 0) ui.view = "notes";
    if (ui.view === "list" && !L.findList(state, ui.listId)) {
      ui.view = "lists";
      ui.listId = null;
    }
    var tab = ui.view === "list" ? "lists" : ui.view;
    renderNow();
    renderAddTargets();
    $("viewNotes").hidden = ui.view !== "notes";
    $("viewTodo").hidden = ui.view !== "todo";
    $("viewMatrix").hidden = ui.view !== "matrix";
    $("viewLists").hidden = ui.view !== "lists";
    $("viewList").hidden = ui.view !== "list";
    $("headerSub").textContent = { notes: "Stickies and categories", todo: "Close them out", lists: "Packing, shopping, anything", matrix: "What matters most" }[tab];
    Array.prototype.forEach.call(document.querySelectorAll(".nav-btn"), function (btn) {
      var on = btn.getAttribute("data-view") === tab;
      btn.classList.toggle("active", on);
      if (on) btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    });
    var todoCount = L.todoNotes(state).length;
    $("todoBadge").hidden = !todoCount;
    $("todoBadge").textContent = String(todoCount);
    if (ui.view === "notes") renderNotes();
    else if (ui.view === "todo") renderTodo();
    else if (ui.view === "matrix") renderMatrix();
    else if (ui.view === "lists") renderListCards();
    else renderListDetail();
    renderSelectBar();
    ui.fresh = {};
    ui.alertKey = alertKey(new Date());
  }

  function setView(view, listId) {
    if (view === "inbox") view = "notes"; // removed tab falls back to Board
    ui.view = view;
    ui.listId = view === "list" ? listId : null;
    ui.newFolder = false;
    ui.pendingNoteId = null;
    ui.selectMode = false;
    ui.selected = {};
    render();
    window.scrollTo(0, 0);
  }


  // ---- v13 select mode: floating bar above the tabs ----
  function visibleOpenIds() {
    var ids = [];
    if (ui.view === "todo") {
      L.todoNotes(state).forEach(function (n) { ids.push(n.id); });
    } else if (ui.view === "notes") {
      L.notesIn(state, null, false).forEach(function (n) { ids.push(n.id); });
      if (!ui.todoCollapsed) L.todoNotes(state).forEach(function (n) { ids.push(n.id); });
      state.folders.forEach(function (f) {
        if (!f.collapsed) L.notesIn(state, f.id, false).forEach(function (n) { ids.push(n.id); });
      });
    }
    return ids;
  }
  function selectedIds() {
    var order = visibleOpenIds(), seen = {}, out = [];
    order.forEach(function (id) { if (ui.selected[id]) { out.push(id); seen[id] = true; } });
    // Selected stickies in a since-collapsed category still count, after the visible ones.
    [null, L.TODO_FOLDER_ID].concat(state.folders.map(function (f) { return f.id; })).forEach(function (fid) {
      L.notesIn(state, fid, false).forEach(function (n) {
        if (ui.selected[n.id] && !seen[n.id]) { out.push(n.id); seen[n.id] = true; }
      });
    });
    return out;
  }
  function toggleSelected(id) {
    if (ui.selected[id]) delete ui.selected[id]; else ui.selected[id] = true;
    render();
  }
  function exitSelect() {
    ui.selectMode = false;
    ui.selected = {};
    render();
  }
  function selectAllVisible() {
    ui.selectMode = true;
    visibleOpenIds().forEach(function (id) { ui.selected[id] = true; });
    render();
  }
  function renderSelectBar() {
    var bar = $("selectBar");
    if (!bar) return;
    var show = ui.view === "notes" || ui.view === "todo";
    bar.hidden = !show;
    document.body.classList.toggle("select-bar-on", show);
    clear(bar);
    if (!show) return;
    function btn(act, label, opts) {
      opts = opts || {};
      return h("button", { type: "button", class: "select-btn" + (opts.cls ? " " + opts.cls : ""),
        "data-select-act": act, "aria-label": opts.aria || label, disabled: opts.disabled || null, text: label });
    }
    if (!ui.selectMode) {
      bar.appendChild(btn("enter", "☑ Select"));
      bar.appendChild(btn("all", "Select all"));
      return;
    }
    var n = selectedIds().length;
    bar.appendChild(h("span", { class: "select-count", text: n + " selected", "aria-live": "polite" }));
    bar.appendChild(btn("all", "All", { aria: "Select all visible" }));
    bar.appendChild(btn("close", "Close", { disabled: !n }));
    bar.appendChild(btn("delete", "Delete", { disabled: !n, cls: "danger" }));
    bar.appendChild(btn("move", "Move", { disabled: !n }));
    bar.appendChild(btn("cancel", "Cancel"));
  }
  function onSelectBarClick(e) {
    var el = e.target.closest("[data-select-act]");
    if (!el || el.disabled) return;
    switch (el.getAttribute("data-select-act")) {
      case "enter": ui.selectMode = true; render(); break;
      case "all": selectAllVisible(); break;
      case "cancel": exitSelect(); break;
      case "close": openBulkSheet("close"); break;
      case "delete": openBulkSheet("delete"); break;
      case "move": openBulkSheet("move"); break;
    }
  }
  function openBulkSheet(kind) {
    var ids = selectedIds();
    if (!ids.length) return;
    var body = $("selectSheetBody");
    clear(body);
    body.appendChild(h("div", { class: "sheet-handle" }));
    var noun = plural(ids.length, "sticky");
    if (kind === "close") {
      body.appendChild(h("p", { class: "close-prompt-title", text: "Close " + noun }));
      body.appendChild(h("label", { class: "sheet-label first", for: "bulkCloseNote", text: "Leave a note on all (optional)" }));
      body.appendChild(h("textarea", { id: "bulkCloseNote", rows: "3", maxlength: "4000", placeholder: "Leave a note (optional)…", "aria-label": "Leave a note on all (optional)" }));
      body.appendChild(h("button", { type: "button", class: "btn btn-primary", "data-bulk": "close-with", text: "✓ Close " + ids.length }));
      body.appendChild(h("div", { class: "row-btns" }, [
        h("button", { type: "button", class: "btn btn-secondary", "data-bulk": "close-without", text: "Close without note" }),
        h("button", { type: "button", class: "btn btn-quiet", "data-bulk": "cancel", text: "Cancel" }),
      ]));
    } else if (kind === "delete") {
      body.appendChild(h("p", { class: "close-prompt-title", text: "Delete " + noun + "?" }));
      body.appendChild(h("p", { class: "fine", text: "They leave the board for good. Undo is offered right after." }));
      body.appendChild(h("div", { class: "row-btns" }, [
        h("button", { type: "button", class: "btn btn-secondary danger-text", "data-bulk": "delete", text: "Delete " + ids.length }),
        h("button", { type: "button", class: "btn btn-quiet", "data-bulk": "cancel", text: "Cancel" }),
      ]));
    } else {
      body.appendChild(h("p", { class: "close-prompt-title", text: "Move " + noun + " to…" }));
      var dests = [{ id: "", name: "Board (loose)" }, { id: L.TODO_FOLDER_ID, name: "✓ To do" }]
        .concat(state.folders.map(function (f) { return { id: f.id, name: f.name }; }));
      dests.forEach(function (d) {
        body.appendChild(h("button", { type: "button", class: "bulk-dest", "data-bulk": "move", "data-dest": d.id, text: d.name }));
      });
      body.appendChild(h("label", { class: "sheet-label", for: "bulkNewFolder", text: "Or a new category" }));
      body.appendChild(h("div", { class: "bulk-new-row" }, [
        h("input", { type: "text", id: "bulkNewFolder", maxlength: "80", placeholder: "New category…", enterkeyhint: "done", autocapitalize: "sentences" }),
        h("button", { type: "button", class: "btn btn-secondary", "data-bulk": "move-new", text: "Move" }),
      ]));
      body.appendChild(h("button", { type: "button", class: "btn btn-quiet", "data-bulk": "cancel", text: "Cancel" }));
    }
    showSheet("selectSheet");
  }
  function bulkMove(ids, destId, destName) {
    var positions = ids.map(function (id) {
      var n = L.findNote(state, id);
      return { id: id, folderId: n ? n.folderId : null, sortOrder: n ? n.sortOrder : null };
    });
    var next = L.moveNotes(state, ids, destId || null);
    exitSelectQuiet();
    commit(next);
    toast("Moved " + plural(ids.length, "sticky") + " to " + destName, {
      action: "Undo",
      onAction: function () { commit(L.restoreNotePositions(state, positions)); },
    });
  }
  function exitSelectQuiet() { ui.selectMode = false; ui.selected = {}; }
  function onSelectSheetClick(e) {
    var el = e.target.closest("[data-bulk]");
    if (!el) return;
    var mode = el.getAttribute("data-bulk");
    var ids = selectedIds();
    if (mode === "cancel" || !ids.length) { closeSheets(); return; }
    if (mode === "close-with" || mode === "close-without") {
      var field = $("bulkCloseNote");
      var text = mode === "close-with" && field ? field.value : "";
      closeSheets(); exitSelectQuiet();
      commit(L.closeNotes(state, ids, new Date(), text));
      toast("Closed " + plural(ids.length, "sticky") + (text ? " · note saved" : ""), {
        action: "Undo",
        onAction: function () { commit(L.reopenNotes(state, ids, new Date())); },
      });
    } else if (mode === "delete") {
      var taken = L.takeNotes(state, ids);
      closeSheets(); exitSelectQuiet();
      commit(taken.state);
      toast("Deleted " + plural(ids.length, "sticky"), {
        action: "Undo",
        onAction: function () { commit(L.restoreNotes(state, taken.removed)); },
      });
    } else if (mode === "move") {
      var dest = el.getAttribute("data-dest") || null;
      var name = dest === L.TODO_FOLDER_ID ? "To do" : dest ? (L.findFolder(state, dest) || {}).name : "the board";
      closeSheets();
      bulkMove(ids, dest, name || "the board");
    } else if (mode === "move-new") {
      var input = $("bulkNewFolder");
      var value = input ? input.value.trim() : "";
      if (!value) { if (input) input.focus(); return; }
      closeSheets();
      if (L.isTodoName(value)) { bulkMove(ids, L.TODO_FOLDER_ID, "To do"); return; }
      var fid = L.uid("f");
      var withFolder = L.addFolder(state, { id: fid, name: value, now: new Date() });
      if (withFolder === state) return;
      state = withFolder; save();
      bulkMove(ids, fid, value);
    }
  }

  // ---- capture box ----

  function bindCapture(cfg) {
    var input = cfg.input;
    var box = cfg.suggest;
    var parsed = null;

    function refresh() {
      input.style.height = "auto";
      input.style.height = input.scrollHeight + "px";
      parsed = null;
      if (input.value.indexOf("\n") < 0) {
        var p = L.parseCapture(input.value, new Date());
        if (p.suggestion) parsed = p;
      }
      clear(box);
      box.hidden = !parsed;
      if (!parsed) return;
      box.appendChild(h("button", { type: "button", class: "chip", "data-suggest": true }, [
        icon(parsed.suggestion.kind === "timer" ? "timer" : "bell"),
        h("span", { text: parsed.suggestion.label }),
      ]));
      box.appendChild(h("span", { class: "suggest-hint", text: "or hit return to save it as typed" }));
    }

    function reset() {
      input.value = "";
      refresh();
    }

    function saveAsTyped() {
      var lines = L.splitLines(input.value);
      if (!lines.length) {
        reset();
        input.focus();
        return;
      }
      var listId = cfg.listId();
      var now = new Date();
      var next = state;
      lines.slice().reverse().forEach(function (text) {
        var id = L.uid("i");
        ui.fresh[id] = true;
        next = L.addItem(next, { id: id, text: text, listId: listId, now: now });
      });
      reset();
      commit(next);
      if (lines.length > 1) toast("Added " + lines.length + " lines");
      input.focus();
    }

    function useSuggestion() {
      if (!parsed) return;
      var p = parsed;
      reset();
      input.focus();
      if (p.suggestion.kind === "timer") startTimer(p.suggestion.minutes, p.text);
      else addReminderLine(p.text, p.suggestion.at, cfg.listId());
    }

    input.addEventListener("input", refresh);
    input.addEventListener("keydown", function (e) {
      if (e.key !== "Enter" || e.shiftKey || e.isComposing) return;
      e.preventDefault();
      saveAsTyped();
    });
    input.addEventListener("beforeinput", function (e) {
      if (e.inputType !== "insertLineBreak") return;
      e.preventDefault();
      saveAsTyped();
    });
    cfg.form.addEventListener("submit", function (e) {
      e.preventDefault();
      saveAsTyped();
    });
    cfg.form.addEventListener("click", function (e) {
      if (!e.target.closest("button")) input.focus();
    });
    // Keeps the cursor (and the phone keyboard) in the box while the chip is tapped.
    box.addEventListener("mousedown", function (e) {
      if (e.target.closest("[data-suggest]")) e.preventDefault();
    });
    box.addEventListener("click", function (e) {
      if (e.target.closest("[data-suggest]")) useSuggestion();
    });

    return { reset: reset };
  }

  // ---- lines ----

  function toggleLine(id) {
    var item = L.findItem(state, id);
    if (!item) return;
    commit(L.toggleItem(state, id, new Date()));
    // On a list the checked line stays in view. In the matrix it is gone, so it gets an Undo.
    if (item.done || (item.listId && ui.view !== "matrix")) return;
    toast("Checked off", {
      action: "Undo",
      onAction: function () {
        var current = L.findItem(state, id);
        if (current && current.done) commit(L.toggleItem(state, id, new Date()));
      },
    });
  }

  function hasAppleReminder(item) {
    return item.handedOff && !!item.remindAt && Date.parse(item.remindAt) > Date.now();
  }

  function deleteLine(id) {
    var item = L.findItem(state, id);
    if (!item) return;
    var taken = L.takeItems(state, function (it) { return it.id === id; });
    commit(taken.state);
    toast(hasAppleReminder(item) ? "Deleted. Its reminder is still in Reminders." : "Deleted", {
      action: "Undo",
      onAction: function () {
        commit(L.restoreItems(state, taken.removed));
      },
    });
  }

  function clearDone(listId) {
    var taken = L.takeItems(state, function (it) {
      return it.done && (it.listId || null) === (listId || null);
    });
    if (!taken.removed.length) return;
    commit(taken.state);
    toast("Cleared " + plural(taken.removed.length, "done line"), {
      action: "Undo",
      onAction: function () {
        commit(L.restoreItems(state, taken.removed));
      },
    });
  }

  function onMainClick(e) {
    // The click that ends a drag belongs to the drag, not to whatever is under it.
    if (Date.now() < drag.quietUntil) return;
    var actEl = e.target.closest("[data-act]");
    if (!actEl) return;
    if (ui.selectMode && ["open-note", "close-note", "todo-priority"].indexOf(actEl.getAttribute("data-act")) >= 0) {
      var selNote = L.findNote(state, actEl.getAttribute("data-note"));
      if (selNote && !selNote.closedAt) { toggleSelected(selNote.id); return; }
    }
    var row = actEl.closest("[data-id]");
    var id = row ? row.getAttribute("data-id") : null;
    var scope = actEl.closest("[data-scope]");
    var listId = scope ? scope.getAttribute("data-scope") : ui.view === "list" ? ui.listId : null;
    var folderEl = actEl.closest("[data-folder]");
    var folderId = folderEl ? folderEl.getAttribute("data-folder") : null;
    switch (actEl.getAttribute("data-act")) {
      case "open-note":
        openNoteSheet(actEl.getAttribute("data-note"));
        break;
      case "close-note":
        openClosePrompt(actEl.getAttribute("data-note"));
        break;
      case "reopen-note":
        commit(L.reopenNote(state, actEl.getAttribute("data-note"), new Date()));
        break;
      case "delete-note":
        deleteNote(actEl.getAttribute("data-note"));
        break;
      case "closed-toggle": {
        var key = actEl.getAttribute("data-key");
        ui.closedOpen[key] = !ui.closedOpen[key];
        render();
        break;
      }
      case "todo-priority": {
        var pn = L.findNote(state, actEl.getAttribute("data-note"));
        if (pn) commit(L.setNotePriority(state, pn.id, ((pn.priority || 0) + 1) % 4, new Date()));
        break;
      }
      case "folder-toggle":
        if (folderId === L.TODO_FOLDER_ID) { ui.todoCollapsed = !ui.todoCollapsed; render(); break; }
        var folder = L.findFolder(state, folderId);
        if (folder) commit(L.setFolderCollapsed(state, folderId, !folder.collapsed));
        break;
      case "group-add": {
        var kind = actEl.getAttribute("data-kind"), tid = actEl.getAttribute("data-target");
        if (kind === "folder") {
          ui.addFolderId = ui.addFolderId === tid ? null : tid;
          if (ui.addFolderId === L.TODO_FOLDER_ID) ui.todoCollapsed = false;
          else if (ui.addFolderId) { var tf = L.findFolder(state, tid); if (tf && tf.collapsed) { state = L.setFolderCollapsed(state, tid, false); save(); } }
          render(); if (ui.addFolderId) $("noteInput").focus();
        } else {
          ui.addListId = ui.addListId === tid ? null : tid;
          if (ui.addListId) { var tl = L.findList(state, tid); if (tl && !tl.expanded) { state = L.setListExpanded(state, tid, true); save(); } }
          render(); if (ui.addListId) $("newListInput").focus();
        }
        break;
      }
      case "folder-edit":
        openFolderSheet(folderId);
        break;
      case "list-toggle":
        var list = L.findList(state, actEl.getAttribute("data-list"));
        if (list) commit(L.setListExpanded(state, list.id, !list.expanded));
        break;
      case "matrix-filter":
        commit(L.updateSettings(state, { matrixFilter: actEl.getAttribute("data-filter") }));
        break;
      case "lists-toggle-all":
        commit(L.setAllListsExpanded(state, actEl.getAttribute("data-open") === "true"));
        break;
      case "toggle":
        toggleLine(id);
        break;
      case "open":
        openItemSheet(id);
        break;
      case "done-toggle":
        ui.showDone[scopeKey(listId)] = !doneShown(listId);
        render();
        break;
      case "clear-done":
        clearDone(listId);
        break;
      case "open-list":
        setView("list", actEl.getAttribute("data-list"));
        break;
      case "archive-list":
        archiveListById(actEl.getAttribute("data-list"));
        break;
      case "unarchive-list":
        unarchiveListById(actEl.getAttribute("data-list"));
        break;
      case "delete-archived":
        deleteArchivedList(actEl.getAttribute("data-list"));
        break;
      case "prev-toggle": {
        var prevId = actEl.getAttribute("data-list");
        ui.prevOpen[prevId] = !ui.prevOpen[prevId];
        render();
        break;
      }
      case "grab-item": {
        var srcRow = actEl.closest("[data-prev]");
        grabFromPrevious(srcRow && srcRow.getAttribute("data-prev"), [actEl.getAttribute("data-item")]);
        break;
      }
      case "grab-all":
        grabFromPrevious(actEl.getAttribute("data-list"), null);
        break;
      case "timer-stop":
        stopTimer(actEl.getAttribute("data-timer"));
        break;
      case "due-clear":
        commit(L.clearReminder(state, id));
        toast("Reminder cleared");
        break;
      case "setup":
        openSettings();
        break;
    }
  }

  function stopTimer(id) {
    var timer = state.timers.filter(function (t) { return t.id === id; })[0];
    if (!timer) return;
    var running = L.timerLeftMs(timer, new Date()) > 0;
    commit(L.removeTimer(state, id));
    if (running) toast(timer.handedOff ? "Stopped here. The Clock timer is still running." : "Timer stopped");
  }

  // ---- line sheet ----

  function showSheet(id) {
    // A toast left over from the last action would sit on top of the sheet.
    hideToast();
    $(id).hidden = false;
    document.body.classList.add("sheet-open");
  }

  function saveSheetText() {
    var field = $("sheetText");
    if (!field || !ui.sheetItemId) return;
    var next = L.updateItemText(state, ui.sheetItemId, field.value);
    if (next === state) return;
    state = next;
    save();
  }

  function closeSheets() {
    if (!$("itemSheet").hidden) saveSheetText();
    if (!$("noteSheet").hidden) saveNoteSheet();
    $("itemSheet").hidden = true;
    $("noteSheet").hidden = true;
    $("settingsSheet").hidden = true;
    $("closeSheet").hidden = true;
    $("selectSheet").hidden = true;
    ui.closePromptId = null;
    document.body.classList.remove("sheet-open");
    ui.sheetItemId = null;
    ui.sheetPickTime = false;
    ui.sheetOtherTimer = false;
    ui.sheetNoteId = null;
    ui.sheetFolderId = null;
    render();
  }

  function localInputValue(date) {
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate()) + "T" + pad(date.getHours()) + ":" + pad(date.getMinutes());
  }

  function reminderOptions(now) {
    var options = [{ label: "In 1 hour", when: new Date(now.getTime() + 60 * 60000) }];
    var tonight = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 20, 0);
    if (tonight.getTime() - now.getTime() > 30 * 60000) options.push({ label: "Tonight 8 PM", when: tonight });
    options.push({ label: "Tomorrow 9 AM", when: new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 9, 0) });
    return options;
  }

  function sheetChip(label, action, data, pressed, attr) {
    var attrs = { type: "button", class: "chip quiet", text: label };
    attrs[attr || "data-sheet"] = action;
    Object.keys(data || {}).forEach(function (k) { attrs["data-" + k] = data[k]; });
    if (pressed != null) attrs["aria-pressed"] = String(pressed);
    return h("button", attrs);
  }

  function renderItemSheet() {
    var item = L.findItem(state, ui.sheetItemId);
    if (!item) {
      closeSheets();
      return;
    }
    var now = new Date();
    var body = $("itemSheetBody");
    clear(body);
    body.appendChild(h("div", { class: "sheet-handle" }));

    body.appendChild(h("label", { class: "sr-only", for: "sheetText", text: "Edit this line" }));
    var field = h("textarea", { id: "sheetText", rows: "2", maxlength: "2000", enterkeyhint: "done" });
    field.value = item.text;
    body.appendChild(field);

    body.appendChild(h("p", { class: "sheet-label", text: "Importance" }));
    var importanceRow = h("div", { class: "chip-row importance-row" });
    QUADRANTS.forEach(function (q) {
      var chip = sheetChip(q.label, "priority", { priority: q.priority }, item.priority === q.priority);
      chip.classList.add("importance-chip", "p" + q.priority);
      chip.insertBefore(h("span", { class: "importance-dot", "aria-hidden": "true" }), chip.firstChild);
      importanceRow.appendChild(chip);
    });
    body.appendChild(importanceRow);

    body.appendChild(h("p", { class: "sheet-label", text: "Remind me" }));
    var meta = reminderMeta(item, now);
    if (meta) {
      body.appendChild(h("p", { class: "sheet-status" + (meta.due ? " due" : "") }, [
        h("span", { text: meta.text }),
        h("button", { type: "button", class: "link", "data-sheet": "clear-reminder", text: "Clear" }),
      ]));
    }
    var remindRow = h("div", { class: "chip-row" });
    reminderOptions(now).forEach(function (opt) {
      remindRow.appendChild(sheetChip(opt.label, "remind", { when: opt.when.toISOString() }));
    });
    remindRow.appendChild(sheetChip("Pick a time", "pick-time", null, ui.sheetPickTime));
    body.appendChild(remindRow);
    if (ui.sheetPickTime) {
      var whenInput = h("input", { type: "datetime-local", id: "sheetWhen", "aria-label": "Reminder time", min: localInputValue(now) });
      whenInput.value = localInputValue(item.remindAt && Date.parse(item.remindAt) > now.getTime()
        ? new Date(item.remindAt)
        : new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 9, 0));
      body.appendChild(h("div", { class: "inline-form" }, [
        whenInput,
        h("button", { type: "button", class: "btn btn-primary", "data-sheet": "set-time", text: "Set" }),
      ]));
    }

    body.appendChild(h("p", { class: "sheet-label", text: "Start a timer" }));
    var timerRow = h("div", { class: "chip-row" });
    TIMER_PRESETS.forEach(function (m) {
      timerRow.appendChild(sheetChip(L.formatMinutes(m), "timer", { minutes: m }));
    });
    timerRow.appendChild(sheetChip("Other", "other-timer", null, ui.sheetOtherTimer));
    body.appendChild(timerRow);
    if (ui.sheetOtherTimer) {
      body.appendChild(h("div", { class: "inline-form" }, [
        h("input", { type: "number", id: "sheetMinutes", inputmode: "numeric", min: "1", max: "1440", placeholder: "Minutes", "aria-label": "Minutes" }),
        h("button", { type: "button", class: "btn btn-primary", "data-sheet": "start-other", text: "Start" }),
      ]));
    }

    body.appendChild(h("p", { class: "sheet-label", text: "Move to" }));
    var moveRow = h("div", { class: "chip-row" });
    var uncatChip = sheetChip("Uncategorized", "move", { list: "" }, !item.listId);
    uncatChip.disabled = !item.listId;
    moveRow.appendChild(uncatChip);
    L.activeLists(state).forEach(function (list) {
      var chip = sheetChip(list.name, "move", { list: list.id }, item.listId === list.id);
      chip.disabled = item.listId === list.id;
      moveRow.appendChild(chip);
    });
    moveRow.appendChild(sheetChip("Make it a sticky", "to-note"));
    body.appendChild(moveRow);
    if (!L.activeLists(state).length) {
      body.appendChild(h("p", { class: "fine", text: "Make a list on the Lists tab and it shows up here." }));
    }

    body.appendChild(h("div", { class: "sheet-foot" }, [
      h("button", { type: "button", class: "btn btn-quiet danger-text", "data-sheet": "delete", text: "Delete" }),
      h("button", { type: "button", class: "btn btn-primary", "data-sheet": "done", text: "Done" }),
    ]));
  }

  function openItemSheet(id) {
    if (!L.findItem(state, id)) return;
    ui.sheetItemId = id;
    ui.sheetPickTime = false;
    ui.sheetOtherTimer = false;
    renderItemSheet();
    showSheet("itemSheet");
  }

  function onItemSheetClick(e) {
    var el = e.target.closest("[data-sheet]");
    if (!el) return;
    var id = ui.sheetItemId;
    saveSheetText();
    var item = L.findItem(state, id);
    if (!item) {
      closeSheets();
      return;
    }
    switch (el.getAttribute("data-sheet")) {
      case "priority":
        commit(L.setPriority(state, id, Number(el.getAttribute("data-priority"))));
        renderItemSheet();
        break;
      case "remind":
        setItemReminder(id, el.getAttribute("data-when"));
        break;
      case "pick-time":
        ui.sheetPickTime = !ui.sheetPickTime;
        renderItemSheet();
        break;
      case "set-time":
        setItemReminder(id, $("sheetWhen").value);
        break;
      case "clear-reminder":
        var apple = hasAppleReminder(item);
        commit(L.clearReminder(state, id));
        renderItemSheet();
        toast(apple ? "Cleared here. Delete it in Reminders too." : "Reminder cleared");
        break;
      case "timer":
        closeSheets();
        startTimer(Number(el.getAttribute("data-minutes")), item.text);
        break;
      case "other-timer":
        ui.sheetOtherTimer = !ui.sheetOtherTimer;
        renderItemSheet();
        if (ui.sheetOtherTimer) $("sheetMinutes").focus();
        break;
      case "start-other":
        var minutes = Math.round(Number($("sheetMinutes").value));
        if (!(minutes >= 1) || minutes > 1440) {
          toast("Timers run from 1 minute to 24 hours");
          break;
        }
        closeSheets();
        startTimer(minutes, item.text);
        break;
      case "move":
        var target = el.getAttribute("data-list") || null;
        var list = target ? L.findList(state, target) : null;
        commit(L.moveItem(state, id, target));
        closeSheets();
        toast("Moved to " + (list ? list.name : "Uncategorized"));
        break;
      case "to-note":
        closeSheets();
        lineToSticky(id);
        break;
      case "delete":
        closeSheets();
        deleteLine(id);
        break;
      case "done":
        closeSheets();
        break;
    }
  }

  // ---- stickies ----

  function bindNoteCapture() {
    var form = $("noteCapture");
    var input = $("noteInput");
    var shiftReturn = false;

    function grow() {
      input.style.height = "auto";
      input.style.height = input.scrollHeight + "px";
    }

    function saveNote() {
      var id = L.uid("n");
      var next = L.addNote(state, { id: id, text: input.value, folderId: ui.addFolderId || undefined, now: new Date() });
      input.value = "";
      grow();
      if (next !== state) {
        ui.fresh[id] = true;
        commit(next);
      }
      input.focus();
    }

    input.addEventListener("input", grow);
    // Return saves. Shift+Return on a keyboard starts a new line in the same sticky.
    input.addEventListener("keydown", function (e) {
      if (e.key !== "Enter" || e.isComposing) return;
      shiftReturn = e.shiftKey;
      if (e.shiftKey) return;
      e.preventDefault();
      saveNote();
    });
    input.addEventListener("beforeinput", function (e) {
      if (e.inputType !== "insertLineBreak") return;
      var keep = shiftReturn;
      shiftReturn = false;
      if (keep) return;
      e.preventDefault();
      saveNote();
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      saveNote();
    });
    form.addEventListener("click", function (e) {
      if (!e.target.closest("button")) input.focus();
    });
  }

  function fileNote(noteId, folderId) {
    var note = L.findNote(state, noteId);
    if (!note) return;
    var from = note.folderId;
    var next = L.moveNote(state, noteId, folderId);
    if (next === state) return;
    commit(next);
    var destId = L.findNote(state, noteId).folderId;
    var folder = L.findFolder(state, destId);
    toast(destId === L.TODO_FOLDER_ID ? "Moved to To do" : folder ? "Moved to " + folder.name : "Back on the board", {
      action: "Undo",
      onAction: function () {
        commit(L.moveNote(state, noteId, from));
      },
    });
  }

  function deleteNote(noteId) {
    var taken = L.takeNote(state, noteId);
    if (!taken.removed) return;
    commit(taken.state);
    toast("Sticky deleted", {
      action: "Undo",
      onAction: function () {
        commit(L.restoreNote(state, taken.removed));
      },
    });
  }

  function lineToSticky(id) {
    var item = L.findItem(state, id);
    if (!item) return;
    var taken = L.takeItems(state, function (it) { return it.id === id; });
    var noteId = L.uid("n");
    var next = L.addNote(taken.state, { id: noteId, text: item.text, now: new Date() });
    if (next === taken.state) return;
    commit(next);
    var reminder = "";
    if (item.remindAt && !item.done) reminder = hasAppleReminder(item) ? " Its reminder is still in Reminders." : " Its reminder was cleared.";
    toast("Now a sticky on the Board." + reminder, {
      action: "Undo",
      onAction: function () {
        commit(L.restoreItems(L.takeNote(state, noteId).state, taken.removed));
      },
    });
  }

  function openNewFolder() {
    ui.newFolder = true;
    render();
    var input = $("newFolderInput");
    input.focus();
    input.scrollIntoView({ block: "center" });
  }

  function closeNewFolder() {
    ui.newFolder = false;
    ui.pendingNoteId = null;
    $("newFolderInput").value = "";
    render();
  }

  function createFolder() {
    var input = $("newFolderInput");
    var id = L.uid("f");
    if (L.isTodoName(input.value)) {
      var waitingTodo = ui.pendingNoteId;
      input.value = ""; ui.newFolder = false; ui.pendingNoteId = null;
      if (waitingTodo) fileNote(waitingTodo, L.TODO_FOLDER_ID); else { render(); toast("To do is already a category"); }
      return;
    }
    var next = L.addFolder(state, { id: id, name: input.value, now: new Date() });
    if (next === state) {
      input.focus();
      return;
    }
    var waiting = ui.pendingNoteId && L.findNote(next, ui.pendingNoteId);
    if (waiting) next = L.moveNote(next, waiting.id, id);
    input.value = "";
    ui.newFolder = false;
    ui.pendingNoteId = null;
    commit(next);
    if (waiting) toast("Made " + L.findFolder(state, id).name + " and moved the sticky in");
  }

  function deleteFolder(folderId) {
    var snapshot = L.removeFolder(state, folderId);
    if (!snapshot.folder) return;
    commit(snapshot.state);
    toast("Deleted “" + snapshot.folder.name + "”." + (snapshot.noteIds.length ? " Its stickies are loose now." : ""), {
      action: "Undo",
      onAction: function () {
        commit(L.restoreFolder(state, snapshot));
      },
    });
  }

  // ---- sticky and folder sheet ----

  function saveNoteSheet() {
    var next = state;
    if (ui.sheetNoteId && $("noteText")) next = L.updateNote(next, ui.sheetNoteId, { text: $("noteText").value }, new Date());
    if (ui.sheetNoteId && $("closeNoteText")) next = L.setCloseNote(next, ui.sheetNoteId, $("closeNoteText").value, new Date());
    if (ui.sheetFolderId && $("folderName")) next = L.renameFolder(next, ui.sheetFolderId, $("folderName").value);
    if (next === state) return;
    state = next;
    save();
  }

  function sheetFoot(deleteLabel, deleteAction) {
    return h("div", { class: "sheet-foot" }, [
      h("button", { type: "button", class: "btn btn-quiet danger-text", "data-nsheet": deleteAction, text: deleteLabel }),
      h("button", { type: "button", class: "btn btn-primary", "data-nsheet": "done", text: "Done" }),
    ]);
  }

  function renderNoteSheet() {
    var body = $("noteSheetBody");
    var folder = ui.sheetFolderId ? L.findFolder(state, ui.sheetFolderId) : null;
    var note = ui.sheetNoteId ? L.findNote(state, ui.sheetNoteId) : null;
    if (!folder && !note) {
      closeSheets();
      return;
    }
    clear(body);
    body.appendChild(h("div", { class: "sheet-handle" }));

    if (folder) {
      var held = L.notesIn(state, folder.id).length;
      body.appendChild(h("label", { class: "sheet-label first", for: "folderName", text: "Category name" }));
      var nameField = h("input", { type: "text", id: "folderName", maxlength: "80", autocomplete: "off", enterkeyhint: "done" });
      nameField.value = folder.name;
      body.appendChild(nameField);
      body.appendChild(h("p", { class: "sheet-label", text: "Color" }));
      var folderSwatches = h("div", { class: "chip-row folder-swatches" });
      folderSwatches.appendChild(h("button", {
        type: "button",
        class: "swatch swatch-none",
        "data-nsheet": "folder-color",
        "data-color": "",
        "aria-pressed": String(!L.cleanFolderColor(folder.color)),
        "aria-label": "No color",
        text: "✕",
      }));
      L.FOLDER_COLORS.forEach(function (color) {
        folderSwatches.appendChild(h("button", {
          type: "button",
          class: "swatch sticky-" + color,
          "data-nsheet": "folder-color",
          "data-color": color,
          "aria-pressed": String(L.cleanFolderColor(folder.color) === color),
          "aria-label": COLOR_NAMES[color],
        }));
      });
      body.appendChild(folderSwatches);
      body.appendChild(h("p", { class: "fine sheet-note", text: held ? "Holds " + plural(held, "sticky") + ". Deleting the category keeps them on the board." : "Nothing in this folder." }));
      body.appendChild(sheetFoot("Delete category", "delete-folder"));
      return;
    }

    body.appendChild(h("label", { class: "sr-only", for: "noteText", text: "Edit this sticky" }));
    var field = h("textarea", { id: "noteText", class: "note-big sticky-" + note.color, rows: "8", maxlength: "4000" });
    field.value = note.text;
    body.appendChild(field);

    body.appendChild(h("p", { class: "sheet-label", text: "Color" }));
    var swatches = h("div", { class: "chip-row" });
    L.NOTE_COLORS.forEach(function (color) {
      swatches.appendChild(h("button", {
        type: "button",
        class: "swatch sticky-" + color,
        "data-nsheet": "color",
        "data-color": color,
        "aria-pressed": String(note.color === color),
        "aria-label": COLOR_NAMES[color],
      }));
    });
    body.appendChild(swatches);

    body.appendChild(h("p", { class: "sheet-label", text: "Category" }));
    var folderRow = h("div", { class: "chip-row" });
    var none = sheetChip("Board", "folder", { folder: "" }, !note.folderId, "data-nsheet");
    none.disabled = !note.folderId;
    folderRow.appendChild(none);
    var todoChip = sheetChip("To do", "folder", { folder: L.TODO_FOLDER_ID }, note.folderId === L.TODO_FOLDER_ID, "data-nsheet");
    todoChip.disabled = note.folderId === L.TODO_FOLDER_ID;
    folderRow.appendChild(todoChip);
    state.folders.forEach(function (f) {
      var chip = sheetChip(f.name, "folder", { folder: f.id }, note.folderId === f.id, "data-nsheet");
      chip.disabled = note.folderId === f.id;
      folderRow.appendChild(chip);
    });
    body.appendChild(folderRow);
    body.appendChild(h("p", { class: "sheet-label", text: "Priority" }));
    var priRow = h("div", { class: "chip-row" });
    [[0, "None"], [1, "!"], [2, "!!"], [3, "!!!"]].forEach(function (opt) {
      var chip = sheetChip(opt[1], "priority", { priority: String(opt[0]) }, (note.priority || 0) === opt[0], "data-nsheet");
      chip.disabled = (note.priority || 0) === opt[0];
      priRow.appendChild(chip);
    });
    body.appendChild(priRow);
    if (!note.closedAt) {
      body.appendChild(h("p", { class: "sheet-label", text: "Order in group" }));
      var ordRow = h("div", { class: "chip-row" });
      ordRow.appendChild(sheetChip("◀ Earlier", "nudge", { dir: "-1" }, false, "data-nsheet"));
      ordRow.appendChild(sheetChip("Later ▶", "nudge", { dir: "1" }, false, "data-nsheet"));
      body.appendChild(ordRow);
    }
    if (note.closedAt || note.closeNote || (note.closeHistory && note.closeHistory.length)) {
      body.appendChild(h("label", { class: "sheet-label", for: "closeNoteText", text: "Close-out note" + (note.closedAt ? " · closed " + shortDate(note.closedAt) : "") }));
      var closeField = h("textarea", { id: "closeNoteText", rows: "2", maxlength: "4000", placeholder: "Leave a note (optional)…" });
      closeField.value = note.closeNote || "";
      body.appendChild(closeField);
      (note.closeHistory || []).slice(0, -1).forEach(function (entry) {
        body.appendChild(h("p", { class: "close-history", text: shortDate(entry.closedAt) + " — " + (entry.note || "closed without a note") }));
      });
    }
    body.appendChild(h("button", { type: "button", class: "btn btn-secondary", "data-nsheet": note.closedAt ? "reopen" : "close-note", text: note.closedAt ? "↩ Reopen sticky" : "✓ Close out sticky" }));
    body.appendChild(sheetFoot("Delete", "delete"));
  }

  function openNoteSheet(noteId) {
    if (!L.findNote(state, noteId)) return;
    ui.sheetNoteId = noteId;
    ui.sheetFolderId = null;
    renderNoteSheet();
    showSheet("noteSheet");
  }

  function openFolderSheet(folderId) {
    if (folderId === L.TODO_FOLDER_ID || !L.findFolder(state, folderId)) return;
    ui.sheetFolderId = folderId;
    ui.sheetNoteId = null;
    renderNoteSheet();
    showSheet("noteSheet");
  }

  function onNoteSheetClick(e) {
    var el = e.target.closest("[data-nsheet]");
    if (!el) return;
    var noteId = ui.sheetNoteId;
    var folderId = ui.sheetFolderId;
    saveNoteSheet();
    switch (el.getAttribute("data-nsheet")) {
      case "color":
        commit(L.updateNote(state, noteId, { color: el.getAttribute("data-color") }, new Date()));
        renderNoteSheet();
        break;
      case "folder":
        closeSheets();
        fileNote(noteId, el.getAttribute("data-folder") || null);
        break;
      case "priority":
        commit(L.setNotePriority(state, noteId, Number(el.getAttribute("data-priority")), new Date()));
        renderNoteSheet();
        break;
      case "nudge":
        commit(L.nudgeNote(state, noteId, Number(el.getAttribute("data-dir"))));
        renderNoteSheet();
        break;
      case "close-note":
        closeSheets();
        openClosePrompt(noteId);
        break;
      case "reopen":
        closeSheets();
        commit(L.reopenNote(state, noteId, new Date()));
        break;
      case "delete":
        closeSheets();
        deleteNote(noteId);
        break;
      case "folder-color":
        commit(L.setFolderColor(state, folderId, el.getAttribute("data-color") || null));
        renderNoteSheet();
        break;
      case "delete-folder":
        closeSheets();
        deleteFolder(folderId);
        break;
      case "done":
        closeSheets();
        break;
    }
  }

  // ---- dragging: a sticky onto a folder, a matrix line into another box ----

  function cancelPending() {
    if (!drag.pending) return;
    clearTimeout(drag.pending.timer);
    drag.pending = null;
  }

  function onDragDown(e) {
    if (ui.selectMode) return; // tap toggles selection, never lifts
    if (drag.active || drag.pending) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (e.target.closest(".closed-btn,.todo-check,.todo-pri")) return;
    var card = e.target.closest("[data-drag]");
    if (!card) return;
    var touch = e.pointerType !== "mouse";
    drag.pending = {
      kind: card.getAttribute("data-drag"),
      id: card.getAttribute("data-note") || card.getAttribute("data-id"),
      card: card,
      pointerId: e.pointerId,
      touch: touch,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      // A finger has to rest on the sticky first, so that a swipe still scrolls the page.
      timer: touch ? setTimeout(beginDrag, HOLD_MS) : null,
    };
  }

  /** The tray opens on the half of the screen the finger is not on, so it never covers the sticky being lifted. */
  function dropTray(note, fingerY) {
    var row = h("div", { class: "drop-row" });
    if (note.folderId !== L.TODO_FOLDER_ID) row.appendChild(h("div", { class: "drop-chip drop-todo", "data-drop": "folder:" + L.TODO_FOLDER_ID }, [h("span", { text: "✓ To do" })]));
    state.folders.forEach(function (f) {
      if (f.id === note.folderId) return;
      row.appendChild(h("div", { class: "drop-chip" + (f.color ? " folder-color folder-color-" + L.cleanFolderColor(f.color) : ""), "data-drop": "folder:" + f.id }, [icon("folder"), h("span", { text: f.name })]));
    });
    if (note.folderId) row.appendChild(h("div", { class: "drop-chip", "data-drop": "loose" }, [h("span", { text: "Board" })]));
    row.appendChild(h("div", { class: "drop-chip drop-new", "data-drop": "new-folder" }, [h("span", { text: "+ New category" })]));
    return h("div", { class: "drop-tray " + (fingerY > window.innerHeight * 0.55 ? "at-top" : "at-bottom"), id: "dropTray" }, [
      h("p", { class: "drop-title", text: "Drop on a sticky to reorder · or a category" }),
      row,
    ]);
  }

  function beginDrag() {
    var p = drag.pending;
    drag.pending = null;
    if (!p) return;
    clearTimeout(p.timer);
    var note = p.kind === "note" ? L.findNote(state, p.id) : null;
    var found = note || (p.kind === "item" && L.findItem(state, p.id));
    if (!found || !p.card.isConnected) return;
    var rect = p.card.getBoundingClientRect();
    var ghost = p.card.cloneNode(true);
    ghost.className = p.card.className.replace(/\bfresh\b/, "") + " drag-ghost";
    ghost.removeAttribute("data-act");
    ghost.removeAttribute("data-drag");
    ghost.style.width = rect.width + "px";
    ghost.style.height = rect.height + "px";
    hideToast();
    document.body.appendChild(ghost);
    // Stickies get a panel of folders. A matrix line needs none: its four boxes are already on screen.
    if (note && ui.view !== "matrix") document.body.appendChild(dropTray(note, p.y));
    document.body.classList.add("dragging");
    p.card.classList.add("lifted");
    drag.active = true;
    drag.stale = false;
    drag.id = p.id;
    drag.kind = p.kind;
    drag.pointerId = p.pointerId;
    drag.card = p.card;
    drag.ghost = ghost;
    drag.offX = p.x - rect.left;
    drag.offY = p.y - rect.top;
    drag.over = null;
    drag.place = null;
    drag.placeholder = null;
    if (note && ui.view === "notes") {
      var ph = document.createElement("div");
      ph.className = "sticky drag-placeholder";
      ph.style.height = rect.height + "px";
      drag.placeholder = ph;
    }
    moveDrag(p.x, p.y);
    // The sticky rises to sit just above the finger, so the folder under the finger stays in view.
    ghost.getBoundingClientRect();
    ghost.style.top = -Math.round(rect.height + 6 - drag.offY) + "px";
    if (p.touch && navigator.vibrate) navigator.vibrate(12);
  }

  function moveDrag(x, y) {
    drag.ghost.style.transform = "translate(" + Math.round(x - drag.offX) + "px, " + Math.round(y - drag.offY) + "px) rotate(4deg)";
    var under = document.elementFromPoint(x, y);
    // v12 live placeholder: hovering a sticky (or its grid) shows the gap
    // where the dragged sticky will land, before/after by finger position.
    if (drag.placeholder && drag.kind === "note") {
      var cardEl = under ? under.closest(".sticky[data-note]") : null;
      var gridEl = under ? under.closest(".sticky-grid") : null;
      var place = null;
      if (cardEl && cardEl !== drag.card && gridEl) {
        var r = cardEl.getBoundingClientRect();
        var after = (y > r.top + r.height * 0.66) || (y > r.top + r.height / 3 && x > r.left + r.width / 2);
        place = { folderId: gridEl.getAttribute("data-grid-folder") || null, beforeId: null, el: cardEl, after: after };
        if (!after) place.beforeId = cardEl.getAttribute("data-note");
        else {
          var sib = cardEl.nextElementSibling;
          while (sib && !sib.classList.contains("sticky")) sib = sib.nextElementSibling;
          place.beforeId = sib && sib !== drag.card ? sib.getAttribute("data-note") : null;
          if (sib === drag.card) {
            var sib2 = sib.nextElementSibling;
            place.beforeId = sib2 ? sib2.getAttribute("data-note") : null;
          }
        }
      } else if (gridEl) {
        place = { folderId: gridEl.getAttribute("data-grid-folder") || null, beforeId: null, el: null, after: true, grid: gridEl };
      }
      var key = place ? (place.folderId || "") + "|" + (place.beforeId || "end") : "";
      if (key !== drag.placeKey) {
        drag.placeKey = key;
        drag.place = place;
        if (drag.placeholder.parentNode) drag.placeholder.parentNode.removeChild(drag.placeholder);
        if (place && place.el) place.el.parentNode.insertBefore(drag.placeholder, place.after ? place.el.nextSibling : place.el);
        else if (place && place.grid) place.grid.appendChild(drag.placeholder);
      }
      if (place) {
        if (drag.over) { drag.over.classList.remove("drop-over"); drag.over = null; }
        return;
      }
    }
    var target = under ? under.closest("[data-drop]") : null;
    if (target === drag.over) return;
    if (drag.over) drag.over.classList.remove("drop-over");
    drag.over = target;
    if (target) target.classList.add("drop-over");
  }

  function endDrag(drop) {
    var place = drop ? drag.place : null;
    if (drag.placeholder && drag.placeholder.parentNode) drag.placeholder.parentNode.removeChild(drag.placeholder);
    drag.placeholder = null;
    drag.place = null;
    drag.placeKey = "";
    var target = drop && drag.over ? drag.over.getAttribute("data-drop") : null;
    var noteId = drag.id;
    var kind = drag.kind;
    if (drag.over) drag.over.classList.remove("drop-over");
    if (drag.ghost.parentNode) drag.ghost.parentNode.removeChild(drag.ghost);
    var tray = $("dropTray");
    if (tray) tray.parentNode.removeChild(tray);
    drag.card.classList.remove("lifted");
    document.body.classList.remove("dragging");
    drag.active = false;
    drag.over = null;
    drag.ghost = null;
    drag.card = null;
    drag.quietUntil = Date.now() + 300;
    if (drag.stale) render();
    if (place && kind === "note") {
      var before = L.findNote(state, noteId);
      commit(L.reorderNote(state, noteId, place.folderId, place.beforeId));
      if (before && (before.folderId || null) !== (place.folderId || null)) toast("Moved · in position");
      return;
    }
    if (!target) return;
    if (target.indexOf("q:") === 0) {
      setImportance(noteId, Number(target.slice(2)), kind);
      return;
    }
    if (kind === "item") return;
    if (target === "new-folder") {
      ui.pendingNoteId = noteId;
      openNewFolder();
    } else if (target === "loose") {
      fileNote(noteId, null);
    } else {
      fileNote(noteId, target.slice("folder:".length));
    }
  }

  function onPointerMove(e) {
    if (drag.active) {
      if (e.pointerId === drag.pointerId) moveDrag(e.clientX, e.clientY);
      return;
    }
    var p = drag.pending;
    if (!p || e.pointerId !== p.pointerId) return;
    p.x = e.clientX;
    p.y = e.clientY;
    var moved = Math.abs(p.x - p.startX) + Math.abs(p.y - p.startY);
    if (p.touch) {
      if (moved > HOLD_SLOP) cancelPending();
    } else if (moved > MOUSE_SLOP) {
      beginDrag();
    }
  }

  function onPointerUp(e) {
    if (drag.active) {
      if (e.pointerId !== drag.pointerId) return;
      moveDrag(e.clientX, e.clientY);
      endDrag(true);
      return;
    }
    cancelPending();
  }

  function onPointerCancel(e) {
    if (drag.active) {
      if (e.pointerId === drag.pointerId) endDrag(false);
      return;
    }
    cancelPending();
  }

  function bindDrag() {
    var main = document.querySelector("main");
    main.addEventListener("pointerdown", onDragDown);
    document.addEventListener("pointermove", onPointerMove);
    document.addEventListener("pointerup", onPointerUp);
    document.addEventListener("pointercancel", onPointerCancel);
    // Once a sticky is lifted the page must hold still under the finger.
    document.addEventListener("touchmove", function (e) {
      if (drag.active && e.cancelable) e.preventDefault();
    }, { passive: false });
    main.addEventListener("contextmenu", function (e) {
      if (e.target.closest("[data-drag]")) e.preventDefault();
    });
    window.addEventListener("blur", function () {
      if (drag.active) endDrag(false);
      cancelPending();
    });
  }

  // ---- lists ----

  function createList() {
    var input = $("newListInput");
    var target = L.findList(state, ui.addListId);
    if (target && !target.archivedAt) {
      var lines = L.splitLines(input.value);
      if (!lines.length) { input.focus(); return; }
      var next2 = state, now2 = new Date();
      lines.slice().reverse().forEach(function (text) {
        var iid = L.uid("i"); ui.fresh[iid] = true;
        next2 = L.addItem(next2, { id: iid, text: text, listId: target.id, now: now2 });
      });
      input.value = "";
      commit(next2);
      if (lines.length > 1) toast("Added " + lines.length + " lines to " + target.name);
      input.focus();
      return;
    }
    var id = L.uid("l");
    var next = L.addList(state, { id: id, name: input.value, now: new Date() });
    if (next === state) {
      input.focus();
      return;
    }
    input.value = "";
    state = next;
    save();
    setView("list", id);
    // With previous lists to grab from, leave the keyboard down so the rows show.
    if (!L.previousLists(state, id).length) $("listInput").focus();
  }

  function renameCurrentList() {
    var input = $("listName");
    var list = L.findList(state, ui.listId);
    if (!list) return;
    commit(L.renameList(state, list.id, input.value));
    input.value = L.findList(state, list.id).name;
  }

  function uncheckCurrentList() {
    var result = L.uncheckAll(state, ui.listId);
    if (!result.changed.length) return;
    commit(result.state);
    toast("Unchecked " + plural(result.changed.length, "line"), {
      action: "Undo",
      onAction: function () {
        commit(L.recheck(state, result.changed));
      },
    });
  }

  function duplicateCurrentList() {
    var id = L.uid("l");
    var next = L.duplicateList(state, ui.listId, { id: id, now: new Date() });
    if (next === state) return;
    state = next;
    save();
    setView("list", id);
    toast("Copied with nothing checked");
  }

  function archiveListById(id) {
    var list = L.findList(state, id);
    if (!list || list.archivedAt) return;
    commit(L.archiveList(state, id, new Date()));
    if (ui.view === "list" && ui.listId === id) setView("lists");
    toast("Archived \u201c" + list.name + "\u201d", {
      action: "Undo",
      onAction: function () { commit(L.unarchiveList(state, id)); },
    });
  }

  function unarchiveListById(id) {
    var list = L.findList(state, id);
    if (!list || !list.archivedAt) return;
    commit(L.unarchiveList(state, id));
    toast("Unarchived \u201c" + list.name + "\u201d", {
      action: "Undo",
      onAction: function () { commit(L.archiveList(state, id, new Date())); },
    });
  }

  function deleteArchivedList(id) {
    var snapshot = L.removeList(state, id);
    if (!snapshot.list) return;
    commit(snapshot.state);
    toast("Deleted \u201c" + snapshot.list.name + "\u201d", {
      action: "Undo",
      onAction: function () { commit(L.restoreList(state, snapshot)); },
    });
  }

  function grabFromPrevious(sourceId, itemIds) {
    if (!sourceId || !ui.listId) return;
    var result = L.grabItems(state, sourceId, ui.listId, { itemIds: itemIds, now: new Date() });
    if (!result.added) {
      toast(itemIds ? "Already on this list" : "Nothing new to grab");
      return;
    }
    commit(result.state);
    toast("Grabbed " + plural(result.added, "line"));
  }

  function deleteCurrentList() {
    var snapshot = L.removeList(state, ui.listId);
    if (!snapshot.list) return;
    state = snapshot.state;
    save();
    setView("lists");
    toast("Deleted “" + snapshot.list.name + "”", {
      action: "Undo",
      onAction: function () {
        commit(L.restoreList(state, snapshot));
      },
    });
  }

  // ---- settings and backup ----

  function fillSettings() {
    $("timerReady").checked = state.settings.timerReady;
    $("reminderReady").checked = state.settings.reminderReady;
    $("timerShortcut").value = state.settings.timerShortcut;
    $("reminderShortcut").value = state.settings.reminderShortcut;
  }

  function saveSettings() {
    commit(L.updateSettings(state, {
      timerReady: $("timerReady").checked,
      reminderReady: $("reminderReady").checked,
      timerShortcut: $("timerShortcut").value,
      reminderShortcut: $("reminderShortcut").value,
    }));
    fillSettings();
  }

  function openSettings() {
    fillSettings();
    showSheet("settingsSheet");
  }

  function exportJson() {
    var payload = {
      app: APP_ID,
      exportedAt: new Date().toISOString(),
      version: state.version,
      items: state.items,
      lists: state.lists,
      notes: state.notes,
      folders: state.folders,
      settings: state.settings,
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = h("a", { href: url, download: "jot-" + new Date().toISOString().slice(0, 10) + ".json" });
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast("Exported " + (countList([[state.items.length, "line"], [state.lists.length, "list"], [state.notes.length, "sticky"], [state.folders.length, "folder"]]) || "an empty backup"));
  }

  function importJson(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onerror = function () {
      toast("Couldn’t read that file");
    };
    reader.onload = function () {
      var slice;
      try {
        slice = JSON.parse(reader.result);
      } catch (e) {
        toast("That file isn’t a Jot backup");
        return;
      }
      if (typeof AppsBackup !== "undefined" && AppsBackup.isUnifiedBackup(slice)) {
        slice = AppsBackup.getAppSlice(slice, APP_ID);
        if (!slice) {
          toast("That backup has nothing for Jot");
          return;
        }
      }
      if (!slice || !Array.isArray(slice.items) || !Array.isArray(slice.lists)) {
        toast("That file isn’t a Jot backup");
        return;
      }
      var next = L.mergeState(state, slice);
      var added = countList([
        [next.items.length - state.items.length, "line"],
        [next.lists.length - state.lists.length, "list"],
        [next.notes.length - state.notes.length, "sticky"],
        [next.folders.length - state.folders.length, "folder"],
      ]);
      commit(next);
      toast(added ? "Added " + added : "Nothing new in that file");
    };
    reader.readAsText(file);
  }

  function bindTodoCapture() {
    var form = $("todoCapture"), input = $("todoInput");
    function saveTodo() {
      var id = L.uid("n");
      var next = L.addNote(state, { id: id, text: input.value, folderId: L.TODO_FOLDER_ID, now: new Date() });
      input.value = "";
      if (next !== state) { ui.fresh[id] = true; commit(next); }
      input.focus();
    }
    input.addEventListener("keydown", function (e) {
      if (e.key !== "Enter" || e.shiftKey || e.isComposing) return;
      e.preventDefault(); saveTodo();
    });
    form.addEventListener("submit", function (e) { e.preventDefault(); saveTodo(); });
  }

  // Quick-export pill from the app shell hovers over content; dock it in the header.
  function dockExport() {
    var bar = document.querySelector(".apps-quick-export-bar");
    var header = document.querySelector(".app-header");
    if (!bar || !header || bar.parentNode === header) return;
    bar.classList.add("export-docked");
    header.insertBefore(bar, $("settingsBtn"));
  }

  // ---- wiring ----

  function init() {
    captures.list = bindCapture({
      form: $("listCapture"),
      input: $("listInput"),
      suggest: $("listSuggest"),
      listId: function () { return ui.listId; },
    });

    bindNoteCapture();
    bindTodoCapture();
    $("noteTargetChip").addEventListener("click", function () { ui.addFolderId = null; render(); $("noteInput").focus(); });
    $("listTargetChip").addEventListener("click", function () { ui.addListId = null; render(); $("newListInput").focus(); });
    bindDrag();
    dockExport();
    if (window.MutationObserver) new MutationObserver(dockExport).observe(document.body, { childList: true });
    $("collapseAllBtn").addEventListener("click", function () {
      var collapse = !ui.todoCollapsed || state.folders.some(function (f) { return !f.collapsed; });
      ui.todoCollapsed = collapse;
      commit(L.setAllFoldersCollapsed(state, collapse));
    });
    $("newFolderBtn").addEventListener("click", function () {
      if (ui.newFolder) closeNewFolder();
      else openNewFolder();
    });
    $("newFolderForm").addEventListener("submit", function (e) {
      e.preventDefault();
      createFolder();
    });
    $("selectBar").addEventListener("click", onSelectBarClick);
    $("selectSheetBody").addEventListener("click", onSelectSheetClick);
    $("noteSheetBody").addEventListener("click", onNoteSheetClick);
    $("closeSheetBody").addEventListener("click", onClosePromptClick);
    $("noteSheetBody").addEventListener("keydown", function (e) {
      if (e.target.id !== "folderName" || e.key !== "Enter" || e.isComposing) return;
      e.preventDefault();
      closeSheets();
    });

    document.querySelector("main").addEventListener("click", onMainClick);
    $("itemSheetBody").addEventListener("click", onItemSheetClick);
    $("itemSheetBody").addEventListener("keydown", function (e) {
      if (e.target.id !== "sheetText" || e.key !== "Enter" || e.shiftKey || e.isComposing) return;
      e.preventDefault();
      closeSheets();
    });

    Array.prototype.forEach.call(document.querySelectorAll(".nav-btn"), function (btn) {
      btn.addEventListener("click", function () {
        setView(btn.getAttribute("data-view"));
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-close-sheet]"), function (btn) {
      btn.addEventListener("click", closeSheets);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      if (document.body.classList.contains("sheet-open")) closeSheets();
      else if (ui.selectMode) exitSelect();
    });
    // A toast can sit over the last button on a short page, so a tap on it clears it.
    $("toast").addEventListener("click", function (e) {
      if (!e.target.closest(".toast-action")) hideToast();
    });

    $("newListForm").addEventListener("submit", function (e) {
      e.preventDefault();
      createList();
    });
    $("backLists").addEventListener("click", function () { setView("lists"); });
    $("listName").addEventListener("change", renameCurrentList);
    $("listName").addEventListener("keydown", function (e) {
      if (e.key === "Enter") $("listName").blur();
    });
    $("uncheckAllBtn").addEventListener("click", uncheckCurrentList);
    $("duplicateBtn").addEventListener("click", duplicateCurrentList);
    $("deleteListBtn").addEventListener("click", deleteCurrentList);
    $("archiveListBtn").addEventListener("click", function () {
      var list = L.findList(state, ui.listId);
      if (!list) return;
      if (list.archivedAt) unarchiveListById(list.id);
      else archiveListById(list.id);
    });
    document.querySelector("main").addEventListener("input", function (e) {
      if (e.target.id !== "prevSearch") return;
      var q = e.target.value.trim().toLowerCase();
      Array.prototype.forEach.call(document.querySelectorAll(".prev-row"), function (row) {
        row.hidden = !!q && row.getAttribute("data-search").indexOf(q) < 0;
      });
    });

    $("settingsBtn").addEventListener("click", openSettings);
    ["timerReady", "reminderReady", "timerShortcut", "reminderShortcut"].forEach(function (id) {
      $(id).addEventListener("change", saveSettings);
    });
    $("testTimerBtn").addEventListener("click", function () {
      saveSettings();
      handOff(L.timerShortcutUrl(state.settings, 1));
    });
    $("testReminderBtn").addEventListener("click", function () {
      saveSettings();
      handOff(L.reminderShortcutUrl(state.settings, "Jot test", new Date(Date.now() + 150000)));
    });
    $("exportBtn").addEventListener("click", exportJson);
    $("importFile").addEventListener("change", function () {
      importJson($("importFile").files[0]);
      $("importFile").value = "";
    });

    window.addEventListener("storage", function (e) {
      if (e.key !== L.STORAGE_KEY) return;
      state = load();
      render();
    });
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) render();
    });
    window.addEventListener("pageshow", function () { render(); });

    render();
    setInterval(tick, 1000);
    // iPhone will not raise the keyboard without a tap, so only desktop gets focus on open.
    if (window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches) $("noteInput").focus();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
