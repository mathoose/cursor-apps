(function () {
  "use strict";

  var Store = window.HiveStore;
  var catalog = [];
  var names = {};
  var building = { rooms: [] };
  var feed = { entries: [] };
  var versions = { apps: {} };
  var state = Store ? Store.readState() : { version: 1, rooms: [], notes: [], archived: [], tab: "rooms" };

  function $(id) { return document.getElementById(id); }

  function toast(text) {
    var el = $("toast");
    if (!el) return;
    el.textContent = text;
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove("show"); }, 1800);
  }

  function hideBoot() {
    var box = $("boot-fallback");
    if (box) box.hidden = true;
  }

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function svgIcon(key, label) {
    var k = String(key || "app").toLowerCase();
    var h = 0;
    for (var i = 0; i < k.length; i += 1) h = (h * 31 + k.charCodeAt(i)) % 360;
    var c = "hsl(" + h + ",70%,42%)";
    var c2 = "hsl(" + ((h + 50) % 360) + ",70%,32%)";
    function P(d, f) { return '<path d="' + d + '" fill="' + (f || c) + '"/>'; }
    var s = "";
    if (/printer|print/.test(k)) s = P("M8 14h24v14H8z") + P("M12 6h16v10H12z", c2) + P("M14 24h12v10H14z", "#fffaf6");
    else if (/drawer|grid|bin|shelf|cubby|closet|modeler|mathoose/.test(k)) s = P("M6 8h28v24H6z", c2) + P("M9 11h10v8H9zM21 11h10v8H21zM9 21h10v8H9zM21 21h10v8H21z");
    else if (/habit|step|chart|stock|grocery|price/.test(k)) s = P("M7 32V18h6v14zM17 32V10h6v22zM27 32V14h6v18z") + P("M6 12l10-5 8 4 10-6-1 4-9 5-8-4-9 5z", c2);
    else if (/coffee|drink|buffet|food/.test(k)) s = P("M9 13h19l-3 19H12z") + P("M28 16h3a5 5 0 1 1 0 10h-4l1-4h3a1.5 1.5 0 1 0 0-3h-3z", c2);
    else if (/book|guest|democracy|read/.test(k)) s = P("M10 6h18a4 4 0 0 1 4 4v24H14a4 4 0 0 1-4-4z") + P("M14 11h13v4H14zM14 18h13v3H14z", "#2c1c12");
    else if (/map|city|honeymoon|travel|axes/.test(k)) s = P("M20 35S8 24 8 15a12 12 0 1 1 24 0c0 9-12 20-12 20z") + '<circle cx="20" cy="15" r="5" fill="#2c1c12"/>';
    else if (/jot|list|note|hive/.test(k)) s = P("M10 5h20v30H10z") + P("M14 12h12v3H14zM14 18h12v3H14zM14 24h8v3H14z", "#2c1c12");
    else s = P("M20 5l13 8v14L20 35 7 27V13z") + P("M20 5v15l13-7M20 20L7 13M20 20v15", "#2c1c12");
    return '<svg class="svgic" viewBox="0 0 40 40" role="img" aria-label="' + esc(label || key || "icon") + '" focusable="false">' + s + "</svg>";
  }

  function catalogIds() {
    return catalog.map(function (app) { return app.id; });
  }

  function roomsNow() {
    return Store.mergeLayout(building, state.rooms, catalogIds());
  }

  function hiddenIds() {
    if (window.AppsBackup && AppsBackup.getHiddenAppIds) return AppsBackup.getHiddenAppIds();
    return [];
  }

  function archivedNow() {
    return Store.archivedSet(state, hiddenIds());
  }

  function save(next) {
    state = Store.writeState(next || state);
  }

  function persistRooms(rooms) {
    state.rooms = rooms;
    save(state);
  }


  function versionLabel(id) {
    if (!versions || typeof versions !== "object") return "";
    var apps = versions.apps && typeof versions.apps === "object" ? versions.apps : {};
    var raw = apps[id] || versions[id] || "";
    return typeof raw === "string" ? raw : "";
  }

  // "170 \u00b7 Dec 22, 2026" -> { label: "Dec 22, 2026", time: <ms> }
  function editDate(id) {
    var raw = versionLabel(id);
    var parts = raw.split("\u00b7");
    var label = (parts.length > 1 ? parts.slice(1).join("\u00b7") : raw).trim();
    var time = label ? Date.parse(label) : NaN;
    return { label: label, time: isNaN(time) ? null : time };
  }

  function latestEdit(ids) {
    var best = null;
    (ids || []).forEach(function (id) {
      var d = editDate(id);
      if (d.label && d.time != null && (!best || d.time > best.time)) best = d;
    });
    return best;
  }

  function editDateHtml(id) {
    var d = editDate(id);
    if (!d.label) return "";
    return '<span class="edit-date" title="Latest edit">' + esc(d.label) + "</span>";
  }

  function appName(id) {
    return names[id] || id;
  }

  function copyText(text) {
    if (!text) {
      toast("Nothing to copy");
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast("Copied"); }).catch(function () {
        fallbackCopy(text);
      });
      return;
    }
    fallbackCopy(text);
  }

  function fallbackCopy(text) {
    var area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    try { document.execCommand("copy"); toast("Copied"); }
    catch (e) { toast("Copy failed"); }
    document.body.removeChild(area);
  }

  function setTab(tab) {
    state.tab = tab === "notes" || tab === "desk" ? tab : "rooms";
    save(state);
    render();
  }

  function renderRooms() {
    var root = $("roomsView");
    // Display order is latest revision first (rooms and apps); the stored
    // layout order is untouched, so move/rename/remove still act on it.
    var rooms = Store.sortRoomsByLatest(roomsNow(), versions);
    var archived = archivedNow();
    var collapsed = {};
    (state.collapsedRooms || []).forEach(function (id) { collapsed[id] = true; });
    var html = '<div class="toolbar">' +
      '<button type="button" class="primary" data-act="add-room">Add room</button>' +
      '<button type="button" data-act="copy-layout">Copy layout</button>' +
      '<button type="button" data-act="paste-layout">Paste layout</button>' +
      '<button type="button" data-act="collapse-all">Collapse all</button>' +
      '<button type="button" data-act="expand-all">Expand all</button>' +
      "</div>";
    rooms.forEach(function (room) {
      var seats = room.apps.filter(function (id) { return !archived[id]; });
      var isCollapsed = !!collapsed[room.id];
      html += '<article class="room' + (isCollapsed ? " collapsed" : "") + '" data-room="' + esc(room.id) + '">';
      var roomLatest = latestEdit(seats);
      html += '<div class="room-head">' +
        '<button type="button" class="room-toggle" data-act="toggle-room" data-room="' + esc(room.id) + '"' +
        ' aria-expanded="' + (isCollapsed ? "false" : "true") + '"' +
        ' aria-label="' + (isCollapsed ? "Expand " : "Collapse ") + esc(room.name) + '">' +
        '<span class="chev" aria-hidden="true">' + (isCollapsed ? "\u25b8" : "\u25be") + "</span>" +
        "<h2>" + esc(room.name) + "</h2></button>" +
        (roomLatest ? '<span class="edit-date" title="Latest edit in this room">latest ' + esc(roomLatest.label) + "</span>" : "") +
        '<span class="muted">' + seats.length + "</span></div>";
      if (!isCollapsed) {
        html += '<div class="room-actions">' +
          '<button type="button" data-act="rename-room" data-room="' + esc(room.id) + '">Rename</button>' +
          '<button type="button" data-act="remove-room" data-room="' + esc(room.id) + '">Remove</button>' +
          "</div>";
        if (!seats.length) html += '<p class="muted">No apps in this room on this phone.</p>';
        seats.forEach(function (id) {
          html += '<div class="seat">' + svgIcon(id, appName(id)) +
            '<div><div class="seat-title"><a href="../' + esc(id) + '/">' + esc(appName(id)) + "</a>" + editDateHtml(id) + "</div>" +
            '<div class="row-actions">' +
            '<select data-act="move-app" data-app="' + esc(id) + '" aria-label="Move ' + esc(appName(id)) + '">';
          rooms.forEach(function (opt) {
            html += '<option value="' + esc(opt.id) + '"' + (opt.id === room.id ? " selected" : "") + ">" + esc(opt.name) + "</option>";
          });
          html += "</select>" +
            '<button type="button" data-act="archive-app" data-app="' + esc(id) + '">Archive</button>' +
            '<button type="button" data-act="note-app" data-app="' + esc(id) + '">Note</button>' +
            "</div></div></div>";
        });
      }
      html += "</article>";
    });
    var archivedIds = Store.sortIdsByLatest(
      Object.keys(archived).filter(function (id) { return names[id] || catalogIds().indexOf(id) >= 0 || id === "hive"; }),
      versions
    );
    var archiveCollapsed = !!collapsed.archive;
    html += '<article class="archive' + (archiveCollapsed ? " collapsed" : "") + '"><div class="room-head">' +
      '<button type="button" class="room-toggle" data-act="toggle-room" data-room="archive"' +
      ' aria-expanded="' + (archiveCollapsed ? "false" : "true") + '"' +
      ' aria-label="' + (archiveCollapsed ? "Expand Archive" : "Collapse Archive") + '">' +
      '<span class="chev" aria-hidden="true">' + (archiveCollapsed ? "\u25b8" : "\u25be") + "</span>" +
      "<h2>Archive</h2></button>" +
      '<span class="muted">' + archivedIds.length + "</span></div>";
    if (!archiveCollapsed) {
      if (!archivedIds.length) html += '<p class="muted">Archived apps leave the home screen on this phone.</p>';
      archivedIds.forEach(function (id) {
        html += '<div class="seat">' + svgIcon(id, appName(id)) +
          '<div><div class="seat-title"><strong>' + esc(appName(id)) + "</strong>" + editDateHtml(id) + "</div>" +
          '<div class="row-actions"><button type="button" data-act="restore-app" data-app="' + esc(id) + '">Put back</button></div></div></div>';
      });
    }
    html += "</article>";
    html += '<div class="paste"><label class="muted" for="layoutPaste">Paste a layout that starts with Hive layout from my phone</label>' +
      '<textarea id="layoutPaste" rows="3"></textarea>' +
      '<button type="button" data-act="apply-layout">Apply pasted layout</button></div>';
    root.innerHTML = html;
  }

  function renderNotes() {
    var root = $("notesView");
    var open = state.notes.filter(function (note) { return !note.closed; });
    var closed = state.notes.filter(function (note) { return note.closed; });
    var archived = archivedNow();
    var openByApp = {};
    open.forEach(function (note) { if (note.appId) openByApp[note.appId] = (openByApp[note.appId] || 0) + 1; });
    // Room board: ~15% of the page tall, side-scrolls through rooms with
    // 4 columns visible; each column scrolls up/down on its own and every
    // project is a clear icon button that targets the note below.
    var html = '<div class="note-board" aria-label="Pick a project by room">';
    roomsNow().forEach(function (room) {
      var seats = room.apps.filter(function (id) { return !archived[id]; });
      html += '<div class="note-col"><div class="note-col-head">' + esc(room.name) +
        ' <span class="muted">' + seats.length + "</span></div>";
      if (!seats.length) html += '<p class="muted note-col-empty">No apps</p>';
      seats.forEach(function (id) {
        var count = openByApp[id] || 0;
        html += '<button type="button" class="note-pick" data-act="pick-note-app" data-app="' + esc(id) +
          '" aria-pressed="false" title="Note on ' + esc(appName(id)) + '">' + svgIcon(id, appName(id)) +
          '<span class="note-pick-name">' + esc(appName(id)) + "</span>" +
          (count ? '<span class="note-pick-count" title="' + count + ' open note' + (count === 1 ? "" : "s") + '">' + count + "</span>" : "") +
          "</button>";
      });
      html += "</div>";
    });
    html += "</div>";
    html += '<div class="compose"><div class="fields">' +
      '<select id="noteApp" aria-label="Note on app"><option value="">General note</option>';
    catalog.forEach(function (app) {
      html += '<option value="' + esc(app.id) + '">' + esc(app.name) + "</option>";
    });
    html += '</select><textarea id="noteText" placeholder="Note for an agent"></textarea>' +
      '<div class="note-actions">' +
      '<button type="button" class="primary" data-act="add-note">Add note</button>' +
      '<button type="button" data-act="copy-open-notes">Copy open notes</button>' +
      "</div></div></div>";
    html += '<p class="muted">' + open.length + " open · " + closed.length + " closed</p>";
    open.forEach(function (note) {
      html += noteHtml(note, false);
    });
    if (closed.length) {
      html += '<details class="note"><summary>Closed notes</summary>';
      closed.forEach(function (note) { html += noteHtml(note, true); });
      html += "</details>";
    }
    html += '<div class="paste"><label class="muted" for="notePaste">Paste notes that start with Hive notes for mathoose/cursor-apps</label>' +
      '<textarea id="notePaste" rows="3"></textarea>' +
      '<button type="button" data-act="apply-notes">Read pasted notes</button></div>';
    root.innerHTML = html;
  }

  function noteHtml(note, closed) {
    var where = note.appId ? appName(note.appId) : "General";
    return '<article class="note">' + svgIcon(note.appId || "note", where) +
      "<div><div class=\"note-head\"><strong>" + esc(note.id) + "</strong><span class=\"muted\">" + esc(where) + "</span></div>" +
      "<p>" + esc(note.text) + "</p>" +
      (closed ? '<p class="muted">Closed' + (note.closedByPr ? " by PR " + esc(note.closedByPr) : "") + "</p>" :
        '<div class="note-actions"><button type="button" data-act="copy-note" data-note="' + esc(note.id) + '">Copy for agent</button></div>') +
      "</div></article>";
  }

  function renderDesk() {
    var root = $("deskView");
    var reports = Store.hiveReports(feed);
    var html = '<p class="muted">Reports from pull requests. Project Hub reads the same feed.</p>';
    if (!reports.length) html += '<article class="report">' + svgIcon("hive", "Hive") + "<div><p>No Hive reports yet.</p></div></article>";
    reports.forEach(function (entry) {
      var needs = entry.needsYou ? String(entry.needsYou) : "";
      html += '<article class="report">' + svgIcon(entry.project || "hive", entry.title || "Report") +
        "<div><div class=\"report-head\"><strong>" + esc(entry.title || "Report") + "</strong><span class=\"muted\">" +
        esc(entry.date || "") + (entry.pr ? " · PR " + esc(entry.pr) : "") + "</span></div>" +
        "<p>" + esc(entry.changed || entry.summary || "") + "</p>" +
        (needs ? "<p><strong>Needs you:</strong> " + esc(needs) + "</p>" : '<p class="muted">Needs you: nothing</p>') +
        (entry.footer ? '<p class="muted">Footer: ' + esc(entry.footer) + "</p>" : "") +
        (entry.link ? '<p><a href="' + esc(entry.link) + '">Open</a></p>' : "") +
        "</div></article>";
    });
    root.innerHTML = html;
  }

  function render() {
    try {
      $("roomsView").hidden = state.tab !== "rooms";
      $("notesView").hidden = state.tab !== "notes";
      $("deskView").hidden = state.tab !== "desk";
      document.querySelectorAll(".bottom-nav [data-tab]").forEach(function (btn) {
        btn.setAttribute("aria-pressed", btn.getAttribute("data-tab") === state.tab ? "true" : "false");
      });
      var openNotes = state.notes.filter(function (note) { return !note.closed; }).length;
      $("statusLine").textContent = roomsNow().length + " rooms · " + openNotes + " open note" + (openNotes === 1 ? "" : "s");
      if (state.tab === "rooms") renderRooms();
      else if (state.tab === "notes") renderNotes();
      else renderDesk();
    } catch (err) {
      var main = $("main");
      if (main) main.insertAdjacentHTML("afterbegin", '<p class="muted">This view could not paint. Reload to try again.</p>');
    }
  }

  function onClick(ev) {
    var tabBtn = ev.target.closest("[data-tab]");
    if (tabBtn && tabBtn.closest(".bottom-nav")) {
      setTab(tabBtn.getAttribute("data-tab"));
      return;
    }
    var btn = ev.target.closest("[data-act]");
    if (!btn) return;
    var act = btn.getAttribute("data-act");
    var rooms = roomsNow();
    if (act === "add-room") {
      var name = window.prompt("Room name");
      if (!name) return;
      persistRooms(Store.addRoom(rooms, name));
      render();
    } else if (act === "rename-room") {
      var roomId = btn.getAttribute("data-room");
      var current = rooms.filter(function (room) { return room.id === roomId; })[0];
      var nextName = window.prompt("Rename room", current ? current.name : "");
      if (!nextName) return;
      persistRooms(Store.renameRoom(rooms, roomId, nextName));
      render();
    } else if (act === "toggle-room") {
      state = Store.toggleCollapsedRoom(state, btn.getAttribute("data-room"));
      save(state);
      render();
    } else if (act === "collapse-all" || act === "expand-all") {
      state.collapsedRooms = act === "collapse-all"
        ? rooms.map(function (room) { return room.id; }).concat(["archive"])
        : [];
      save(state);
      render();
    } else if (act === "remove-room") {
      if (rooms.length < 2) { toast("Keep at least one room"); return; }
      persistRooms(Store.removeRoom(rooms, btn.getAttribute("data-room")));
      render();
    } else if (act === "archive-app") {
      var archiveId = btn.getAttribute("data-app");
      if (state.archived.indexOf(archiveId) < 0) state.archived.push(archiveId);
      if (window.AppsBackup && AppsBackup.hideApp) AppsBackup.hideApp(archiveId);
      save(state);
      render();
    } else if (act === "restore-app") {
      var restoreId = btn.getAttribute("data-app");
      state.archived = state.archived.filter(function (id) { return id !== restoreId; });
      if (window.AppsBackup && AppsBackup.unhideApp) AppsBackup.unhideApp(restoreId);
      save(state);
      render();
    } else if (act === "note-app") {
      state.tab = "notes";
      save(state);
      render();
      var select = $("noteApp");
      if (select) select.value = btn.getAttribute("data-app") || "";
      document.querySelectorAll(".note-pick").forEach(function (el) {
        el.setAttribute("aria-pressed", el.getAttribute("data-app") === (btn.getAttribute("data-app") || "") ? "true" : "false");
      });
      var area = $("noteText");
      if (area) area.focus();
    } else if (act === "pick-note-app") {
      var pickId = btn.getAttribute("data-app") || "";
      var pickSelect = $("noteApp");
      var nextId = pickSelect && pickSelect.value === pickId ? "" : pickId;
      if (pickSelect) pickSelect.value = nextId;
      document.querySelectorAll(".note-pick").forEach(function (el) {
        el.setAttribute("aria-pressed", el.getAttribute("data-app") === nextId ? "true" : "false");
      });
      var pickArea = $("noteText");
      if (pickArea) pickArea.focus();
    } else if (act === "add-note") {
      var text = $("noteText") ? $("noteText").value : "";
      var appId = $("noteApp") ? $("noteApp").value : "";
      state = Store.addNote(state, appId, text);
      save(state);
      render();
    } else if (act === "copy-note") {
      var note = state.notes.filter(function (item) { return item.id === btn.getAttribute("data-note"); })[0];
      copyText(Store.copyNoteText(note, note && note.appId ? appName(note.appId) : "general"));
    } else if (act === "copy-open-notes") {
      copyText(Store.copyOpenNotes(state.notes, names));
    } else if (act === "copy-layout") {
      copyText(Store.copyLayoutText(roomsNow()));
    } else if (act === "apply-layout") {
      var pasted = Store.parsePastedLayout($("layoutPaste") ? $("layoutPaste").value : "");
      if (!pasted || !pasted.rooms.length) { toast("Paste a Hive layout"); return; }
      persistRooms(Store.mergeLayout(pasted, pasted.rooms, catalogIds()));
      render();
    } else if (act === "apply-notes") {
      var parsed = Store.parsePastedNotes($("notePaste") ? $("notePaste").value : "");
      toast(parsed.length ? parsed.length + " note id" + (parsed.length === 1 ? "" : "s") + " ready for an agent" : "Paste Hive notes");
    }
  }

  function onChange(ev) {
    if (ev.target && ev.target.id === "noteApp") {
      document.querySelectorAll(".note-pick").forEach(function (el) {
        el.setAttribute("aria-pressed", el.getAttribute("data-app") === ev.target.value ? "true" : "false");
      });
      return;
    }
    var select = ev.target.closest('select[data-act="move-app"]');
    if (!select) return;
    persistRooms(Store.moveApp(roomsNow(), select.getAttribute("data-app"), select.value));
    render();
  }

  function loadJson(url) {
    return fetch(url).then(function (res) {
      if (!res.ok) throw new Error(url);
      return res.json();
    });
  }

  function boot() {
    if (!Store) {
      var msg = $("boot-msg");
      if (msg) msg.textContent = "Hive store failed to load.";
      return;
    }
    document.body.addEventListener("click", onClick);
    document.body.addEventListener("change", onChange);
    Promise.all([
      loadJson("../apps.json?" + Date.now()).catch(function () { return { apps: [] }; }),
      loadJson("building.json?" + Date.now()).catch(function () { return { rooms: [] }; }),
      loadJson("../project-hub/feed.json?" + Date.now()).catch(function () { return { entries: [] }; }),
      loadJson("../versions.json?" + Date.now()).catch(function () { return { apps: {} }; }),
    ]).then(function (parts) {
      var manifest = parts[0] && typeof parts[0] === "object" ? parts[0] : { apps: [] };
      catalog = Array.isArray(manifest.apps) ? manifest.apps.filter(function (app) { return app && app.id; }) : [];
      if (!catalog.some(function (app) { return app.id === "hive"; })) {
        catalog.unshift({ id: "hive", name: "Hive" });
      }
      names = {};
      catalog.forEach(function (app) { names[app.id] = app.name || app.id; });
      building = Store.cleanBuilding(parts[1]);
      feed = parts[2] && typeof parts[2] === "object" ? parts[2] : { entries: [] };
      if (!Array.isArray(feed.entries)) feed.entries = [];
      versions = parts[3] && typeof parts[3] === "object" && !Array.isArray(parts[3]) ? parts[3] : { apps: {} };
      if (!versions.apps || typeof versions.apps !== "object" || Array.isArray(versions.apps)) versions.apps = {};
      state = Store.readState();
      if (!state.rooms.length) state.rooms = Store.mergeLayout(building, [], catalogIds());
      var closed = Store.closeNotesFromFeed(state, feed);
      state = closed.state;
      save(state);
      render();
      hideBoot();
    }).catch(function (err) {
      var msg = $("boot-msg");
      var btn = $("boot-reload");
      if (msg) msg.textContent = "Hive could not load. " + (err && err.message ? err.message : "");
      if (btn) btn.hidden = false;
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
