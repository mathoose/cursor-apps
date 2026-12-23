/**
 * Hive layout, notes, and archive helpers.
 * Browser: window.HiveStore. Node: module.exports.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.HiveStore = api;
})(typeof window !== "undefined" ? window : typeof global !== "undefined" ? global : this, function () {
  "use strict";

  var STORAGE_KEY = "hive-v1";
  var NOTES_PREFIX = "Hive notes for mathoose/cursor-apps";
  var LAYOUT_PREFIX = "Hive layout from my phone";
  var NOTE_ID_RE = /\bn-[a-z0-9]{5}\b/g;

  function asArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function asObject(value) {
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  }

  function cleanId(value) {
    var id = String(value || "").trim();
    return /^[a-z0-9][a-z0-9-]{0,62}$/.test(id) ? id : "";
  }

  function cleanName(value) {
    return String(value || "").replace(/\s+/g, " ").trim().slice(0, 40);
  }

  function slugFromName(name) {
    var slug = cleanName(name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    return slug || "room";
  }

  function uniqueRoomId(rooms, base) {
    var id = cleanId(base) || "room";
    var n = 2;
    var used = {};
    asArray(rooms).forEach(function (room) {
      if (room && room.id) used[room.id] = true;
    });
    while (used[id]) {
      id = (cleanId(base) || "room") + "-" + n;
      n += 1;
    }
    return id;
  }

  function cleanRoom(raw) {
    var obj = asObject(raw);
    if (!obj) return null;
    var id = cleanId(obj.id);
    var name = cleanName(obj.name);
    if (!id || !name) return null;
    var seen = {};
    var apps = [];
    asArray(obj.apps).forEach(function (appId) {
      var idValue = cleanId(appId);
      if (!idValue || seen[idValue]) return;
      seen[idValue] = true;
      apps.push(idValue);
    });
    return { id: id, name: name, apps: apps };
  }

  function cleanBuilding(raw) {
    var obj = asObject(raw);
    var rooms = [];
    var seenRooms = {};
    var seated = {};
    asArray(obj && obj.rooms).forEach(function (room) {
      var clean = cleanRoom(room);
      if (!clean || seenRooms[clean.id]) return;
      seenRooms[clean.id] = true;
      clean.apps = clean.apps.filter(function (appId) {
        if (seated[appId]) return false;
        seated[appId] = true;
        return true;
      });
      rooms.push(clean);
    });
    return { rooms: rooms };
  }

  function cleanNote(raw) {
    var obj = asObject(raw);
    if (!obj) return null;
    var id = String(obj.id || "").trim();
    if (!/^n-[a-z0-9]{5}$/.test(id)) return null;
    var text = String(obj.text || "").replace(/\s+/g, " ").trim().slice(0, 800);
    if (!text) return null;
    return {
      id: id,
      appId: cleanId(obj.appId),
      text: text,
      createdAt: typeof obj.createdAt === "string" ? obj.createdAt : "",
      closed: obj.closed === true,
      closedAt: typeof obj.closedAt === "string" ? obj.closedAt : "",
      closedByPr: obj.closedByPr == null ? "" : String(obj.closedByPr),
    };
  }

  function cleanState(raw) {
    var obj = asObject(raw) || {};
    var notes = [];
    var seenNotes = {};
    asArray(obj.notes).forEach(function (note) {
      var clean = cleanNote(note);
      if (!clean || seenNotes[clean.id]) return;
      seenNotes[clean.id] = true;
      notes.push(clean);
    });
    var archived = [];
    var seenArchived = {};
    asArray(obj.archived).forEach(function (appId) {
      var id = cleanId(appId);
      if (!id || seenArchived[id]) return;
      seenArchived[id] = true;
      archived.push(id);
    });
    var building = cleanBuilding({ rooms: obj.rooms });
    var collapsedRooms = [];
    var seenCollapsed = {};
    asArray(obj.collapsedRooms).forEach(function (roomId) {
      var clean = cleanId(roomId);
      if (!clean || seenCollapsed[clean]) return;
      seenCollapsed[clean] = true;
      collapsedRooms.push(clean);
    });
    return {
      version: 1,
      rooms: building.rooms,
      notes: notes,
      archived: archived,
      collapsedRooms: collapsedRooms,
      tab: obj.tab === "notes" || obj.tab === "desk" ? obj.tab : "rooms",
    };
  }

  function readState(storage) {
    var store = storage || (typeof localStorage !== "undefined" ? localStorage : null);
    if (!store) return cleanState(null);
    try {
      var raw = store.getItem(STORAGE_KEY);
      if (!raw) return cleanState(null);
      return cleanState(JSON.parse(raw));
    } catch (e) {
      return cleanState(null);
    }
  }

  function writeState(state, storage) {
    var store = storage || (typeof localStorage !== "undefined" ? localStorage : null);
    var clean = cleanState(state);
    if (!store) return clean;
    try {
      store.setItem(STORAGE_KEY, JSON.stringify(clean));
    } catch (e) {}
    return clean;
  }

  function seatedIds(rooms) {
    var ids = [];
    asArray(rooms).forEach(function (room) {
      asArray(room && room.apps).forEach(function (appId) {
        if (ids.indexOf(appId) < 0) ids.push(appId);
      });
    });
    return ids;
  }

  function mergeLayout(building, localRooms, catalogIds) {
    var base = cleanBuilding(building);
    var local = cleanBuilding({ rooms: localRooms });
    var rooms = local.rooms.length ? local.rooms : base.rooms;
    if (!rooms.length) {
      rooms = [{ id: "all", name: "All apps", apps: [] }];
    }
    var known = {};
    asArray(catalogIds).forEach(function (id) {
      var clean = cleanId(id);
      if (clean) known[clean] = true;
    });
    var haveCatalog = Object.keys(known).length > 0;
    rooms = rooms.map(function (room) {
      return {
        id: room.id,
        name: room.name,
        apps: room.apps.filter(function (appId) {
          return !haveCatalog || known[appId];
        }),
      };
    });
    var seated = {};
    seatedIds(rooms).forEach(function (id) { seated[id] = true; });
    asArray(catalogIds).forEach(function (id) {
      var clean = cleanId(id);
      if (!clean || seated[clean]) return;
      rooms[rooms.length - 1].apps.push(clean);
      seated[clean] = true;
    });
    return rooms;
  }

  function roomForApp(rooms, appId) {
    var found = null;
    asArray(rooms).forEach(function (room) {
      if (asArray(room.apps).indexOf(appId) >= 0) found = room;
    });
    return found;
  }

  function moveApp(rooms, appId, roomId) {
    var id = cleanId(appId);
    var target = cleanId(roomId);
    if (!id || !target) return rooms;
    var next = cleanBuilding({ rooms: rooms }).rooms.map(function (room) {
      return {
        id: room.id,
        name: room.name,
        apps: room.apps.filter(function (seat) { return seat !== id; }),
      };
    });
    var placed = false;
    next.forEach(function (room) {
      if (room.id === target) {
        room.apps.push(id);
        placed = true;
      }
    });
    if (!placed && next.length) next[next.length - 1].apps.push(id);
    return next;
  }

  function addRoom(rooms, name) {
    var next = cleanBuilding({ rooms: rooms }).rooms;
    var label = cleanName(name);
    if (!label) return next;
    next.push({ id: uniqueRoomId(next, slugFromName(label)), name: label, apps: [] });
    return next;
  }

  function renameRoom(rooms, roomId, name) {
    var label = cleanName(name);
    if (!label) return rooms;
    return cleanBuilding({ rooms: rooms }).rooms.map(function (room) {
      if (room.id !== roomId) return room;
      return { id: room.id, name: label, apps: room.apps.slice() };
    });
  }

  function reorderRoom(rooms, roomId, dir) {
    var next = cleanBuilding({ rooms: rooms }).rooms;
    var at = -1;
    next.forEach(function (room, index) {
      if (room.id === roomId) at = index;
    });
    var to = at + (dir < 0 ? -1 : 1);
    if (at < 0 || to < 0 || to >= next.length) return next;
    var swap = next[at];
    next[at] = next[to];
    next[to] = swap;
    return next;
  }

  function removeRoom(rooms, roomId) {
    var next = cleanBuilding({ rooms: rooms }).rooms;
    if (next.length < 2) return next;
    var moving = [];
    next = next.filter(function (room) {
      if (room.id !== roomId) return true;
      moving = room.apps.slice();
      return false;
    });
    moving.forEach(function (appId) {
      if (next[0].apps.indexOf(appId) < 0) next[0].apps.push(appId);
    });
    return next;
  }

  function makeNoteId(existing) {
    var used = {};
    asArray(existing).forEach(function (note) {
      if (note && note.id) used[note.id] = true;
    });
    var alphabet = "abcdefghijkmnopqrstuvwxyz23456789";
    for (var attempt = 0; attempt < 40; attempt += 1) {
      var id = "n-";
      for (var i = 0; i < 5; i += 1) {
        id += alphabet.charAt(Math.floor(Math.random() * alphabet.length));
      }
      if (!used[id]) return id;
    }
    return "n-" + Date.now().toString(36).slice(-5);
  }

  function addNote(state, appId, text) {
    var clean = cleanState(state);
    var body = String(text || "").replace(/\s+/g, " ").trim().slice(0, 800);
    if (!body) return clean;
    clean.notes.unshift({
      id: makeNoteId(clean.notes),
      appId: cleanId(appId),
      text: body,
      createdAt: new Date().toISOString(),
      closed: false,
      closedAt: "",
      closedByPr: "",
    });
    return clean;
  }

  function copyNoteText(note, appName) {
    var clean = cleanNote(note);
    if (!clean) return "";
    var where = clean.appId ? (appName || clean.appId) : "general";
    return NOTES_PREFIX + "\n" + clean.id + " (" + where + "): " + clean.text;
  }

  function copyOpenNotes(notes, names) {
    var lines = [NOTES_PREFIX];
    asArray(notes).forEach(function (note) {
      var clean = cleanNote(note);
      if (!clean || clean.closed) return;
      var where = clean.appId ? ((names && names[clean.appId]) || clean.appId) : "general";
      lines.push(clean.id + " (" + where + "): " + clean.text);
    });
    return lines.length > 1 ? lines.join("\n") : "";
  }

  function copyLayoutText(rooms) {
    return LAYOUT_PREFIX + "\n" + JSON.stringify({ rooms: cleanBuilding({ rooms: rooms }).rooms }, null, 1);
  }

  function parsePastedNotes(text) {
    var raw = String(text || "");
    if (raw.indexOf(NOTES_PREFIX) !== 0) return [];
    var notes = [];
    raw.split(/\n/).forEach(function (line) {
      var match = line.match(/^(n-[a-z0-9]{5})\b[:\s-]*(?:\([^)]*\)\s*:?\s*)?(.*)$/);
      if (!match) return;
      var body = String(match[2] || "").trim();
      if (!body) return;
      notes.push({ id: match[1], text: body });
    });
    return notes;
  }

  function parsePastedLayout(text) {
    var raw = String(text || "");
    if (raw.indexOf(LAYOUT_PREFIX) !== 0) return null;
    var json = raw.slice(LAYOUT_PREFIX.length).trim();
    try {
      return cleanBuilding(JSON.parse(json));
    } catch (e) {
      return null;
    }
  }

  function noteIdsFromFeed(feed) {
    var ids = {};
    var entries = asArray(asObject(feed) && feed.entries);
    entries.forEach(function (entry) {
      if (!entry || typeof entry !== "object") return;
      var tags = asArray(entry.tags);
      var isReport = entry.kind === "hive-report" || tags.indexOf("hive-report") >= 0;
      if (!isReport) return;
      asArray(entry.noteIds).forEach(function (id) {
        if (/^n-[a-z0-9]{5}$/.test(id)) ids[id] = entry.pr || true;
      });
      var blob = [entry.title, entry.summary, entry.changed, entry.needsYou].join(" ");
      var match;
      NOTE_ID_RE.lastIndex = 0;
      while ((match = NOTE_ID_RE.exec(blob))) {
        ids[match[0]] = entry.pr || true;
      }
    });
    return ids;
  }

  function closeNotesFromFeed(state, feed) {
    var clean = cleanState(state);
    var ids = noteIdsFromFeed(feed);
    var changed = false;
    clean.notes = clean.notes.map(function (note) {
      if (note.closed || !ids[note.id]) return note;
      changed = true;
      return {
        id: note.id,
        appId: note.appId,
        text: note.text,
        createdAt: note.createdAt,
        closed: true,
        closedAt: new Date().toISOString(),
        closedByPr: ids[note.id] === true ? "" : String(ids[note.id]),
      };
    });
    return { state: clean, changed: changed };
  }

  function hiveReports(feed) {
    return asArray(asObject(feed) && feed.entries).filter(function (entry) {
      if (!entry || typeof entry !== "object") return false;
      var tags = asArray(entry.tags);
      return entry.kind === "hive-report" || tags.indexOf("hive-report") >= 0;
    });
  }

  // "170 \u00b7 Dec 22, 2026" -> ms, or null when unknown/unparseable.
  function versionTime(versions, id) {
    var obj = asObject(versions);
    if (!obj) return null;
    var apps = asObject(obj.apps) || {};
    var raw = apps[id] || obj[id] || "";
    if (typeof raw !== "string") return null;
    var parts = raw.split("\u00b7");
    var label = (parts.length > 1 ? parts.slice(1).join("\u00b7") : raw).trim();
    var time = label ? Date.parse(label) : NaN;
    return isNaN(time) ? null : time;
  }

  // Display order only: rooms newest-first by their newest app's latest
  // revision, apps newest-first inside each room. Unknown dates go last;
  // ties keep the stored order. Stored layout is never rewritten by sorting.
  function sortRoomsByLatest(rooms, versions) {
    var decorated = cleanBuilding({ rooms: rooms }).rooms.map(function (room, roomIndex) {
      var apps = room.apps.map(function (id, appIndex) {
        return { id: id, index: appIndex, time: versionTime(versions, id) };
      }).sort(function (a, b) {
        var at = a.time == null ? -Infinity : a.time;
        var bt = b.time == null ? -Infinity : b.time;
        return bt !== at ? bt - at : a.index - b.index;
      });
      var latest = null;
      apps.forEach(function (app) {
        if (app.time != null && (latest == null || app.time > latest)) latest = app.time;
      });
      return {
        room: { id: room.id, name: room.name, apps: apps.map(function (a) { return a.id; }) },
        index: roomIndex,
        latest: latest,
      };
    }).sort(function (a, b) {
      var at = a.latest == null ? -Infinity : a.latest;
      var bt = b.latest == null ? -Infinity : b.latest;
      return bt !== at ? bt - at : a.index - b.index;
    });
    return decorated.map(function (d) { return d.room; });
  }

  function sortIdsByLatest(ids, versions) {
    return asArray(ids).map(function (id, index) {
      return { id: id, index: index, time: versionTime(versions, id) };
    }).sort(function (a, b) {
      var at = a.time == null ? -Infinity : a.time;
      var bt = b.time == null ? -Infinity : b.time;
      return bt !== at ? bt - at : a.index - b.index;
    }).map(function (d) { return d.id; });
  }

  function toggleCollapsedRoom(state, roomId) {
    var clean = cleanState(state);
    var id = cleanId(roomId);
    if (!id) return clean;
    if (clean.collapsedRooms.indexOf(id) >= 0) {
      clean.collapsedRooms = clean.collapsedRooms.filter(function (r) { return r !== id; });
    } else {
      clean.collapsedRooms.push(id);
    }
    return clean;
  }

  function archivedSet(state, hiddenIds) {
    var set = {};
    cleanState(state).archived.forEach(function (id) { set[id] = true; });
    asArray(hiddenIds).forEach(function (id) {
      var clean = cleanId(id);
      if (clean) set[clean] = true;
    });
    return set;
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    NOTES_PREFIX: NOTES_PREFIX,
    LAYOUT_PREFIX: LAYOUT_PREFIX,
    cleanBuilding: cleanBuilding,
    cleanState: cleanState,
    readState: readState,
    writeState: writeState,
    mergeLayout: mergeLayout,
    roomForApp: roomForApp,
    moveApp: moveApp,
    addRoom: addRoom,
    renameRoom: renameRoom,
    reorderRoom: reorderRoom,
    removeRoom: removeRoom,
    addNote: addNote,
    copyNoteText: copyNoteText,
    copyOpenNotes: copyOpenNotes,
    copyLayoutText: copyLayoutText,
    parsePastedNotes: parsePastedNotes,
    parsePastedLayout: parsePastedLayout,
    closeNotesFromFeed: closeNotesFromFeed,
    hiveReports: hiveReports,
    archivedSet: archivedSet,
    seatedIds: seatedIds,
    versionTime: versionTime,
    sortRoomsByLatest: sortRoomsByLatest,
    sortIdsByLatest: sortIdsByLatest,
    toggleCollapsedRoom: toggleCollapsedRoom,
  };
});
