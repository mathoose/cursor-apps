#!/usr/bin/env node
"use strict";

var assert = require("assert");
var fs = require("fs");
var path = require("path");
var Store = require("./store.js");

var apps = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "apps.json"), "utf8"));
var building = JSON.parse(fs.readFileSync(path.join(__dirname, "building.json"), "utf8"));
var ids = (apps.apps || []).map(function (app) { return app.id; }).concat(["hive"]);
var seated = Store.seatedIds(Store.cleanBuilding(building).rooms);

ids.forEach(function (id) {
  assert.ok(seated.indexOf(id) >= 0, "missing seat for " + id);
});
seated.forEach(function (id) {
  assert.ok(ids.indexOf(id) >= 0, "unknown seat " + id);
});
Store.cleanBuilding(building).rooms.forEach(function (room) {
  assert.ok(room.apps.length !== 1, "one-app room " + room.id);
});

var rooms = Store.mergeLayout(building, [], ids);
assert.strictEqual(rooms.length, 7);
rooms = Store.moveApp(rooms, "jot", "media");
assert.strictEqual(Store.roomForApp(rooms, "jot").id, "media");
rooms = Store.addRoom(rooms, "Scratch");
assert.ok(rooms.some(function (room) { return room.name === "Scratch"; }));
rooms = Store.renameRoom(rooms, rooms[rooms.length - 1].id, "Spare");
assert.strictEqual(rooms[rooms.length - 1].name, "Spare");
rooms = Store.reorderRoom(rooms, rooms[0].id, 1);
assert.strictEqual(rooms[1].id, "daily");
var spareId = rooms[rooms.length - 1].id;
rooms = Store.removeRoom(rooms, spareId);
assert.ok(!rooms.some(function (room) { return room.id === spareId; }));

var state = Store.cleanState(null);
state = Store.addNote(state, "jot", "Tighten the sticky row");
assert.ok(/^n-[a-z0-9]{5}$/.test(state.notes[0].id));
var copied = Store.copyNoteText(state.notes[0], "Jot");
assert.ok(copied.indexOf(Store.NOTES_PREFIX) === 0);
assert.ok(copied.indexOf(state.notes[0].id) >= 0);
var layout = Store.copyLayoutText(rooms);
assert.ok(layout.indexOf(Store.LAYOUT_PREFIX) === 0);
assert.ok(Store.parsePastedLayout(layout).rooms.length);

var closed = Store.closeNotesFromFeed(state, {
  entries: [{ kind: "hive-report", tags: ["hive-report"], noteIds: [state.notes[0].id], pr: 12, summary: "did " + state.notes[0].id }],
});
assert.strictEqual(closed.changed, true);
assert.strictEqual(closed.state.notes[0].closed, true);

var bad = Store.cleanState({ rooms: "nope", notes: [{ id: "bad" }], archived: "x" });
assert.deepStrictEqual(bad.rooms, []);
assert.deepStrictEqual(bad.notes, []);
assert.deepStrictEqual(bad.archived, []);


// Latest-revision order: rooms by newest app, apps newest-first, unknown last,
// ties keep stored order, stored layout untouched.
var versionsFixture = {
  "project-hub": "8 \u00b7 Dec 22, 2026",
  apps: {
    "habit-journal": "170 \u00b7 Dec 22, 2026",
    jot: "18 \u00b7 Dec 20, 2026",
    "stamp-book": "3 \u00b7 Dec 4, 2026",
    "guest-books": "18 \u00b7 Dec 21, 2026",
    "media-shelf": "6 \u00b7 Sep 29, 2026",
  },
};
var sortRooms = [
  { id: "media", name: "Media", apps: ["media-shelf", "guest-books", "no-version-app"] },
  { id: "daily", name: "Daily", apps: ["stamp-book", "habit-journal", "jot"] },
  { id: "empty", name: "Empty", apps: [] },
];
var sorted = Store.sortRoomsByLatest(sortRooms, versionsFixture);
assert.deepStrictEqual(sorted.map(function (r) { return r.id; }), ["daily", "media", "empty"]);
assert.deepStrictEqual(sorted[0].apps, ["habit-journal", "jot", "stamp-book"]);
assert.deepStrictEqual(sorted[1].apps, ["guest-books", "media-shelf", "no-version-app"]);
assert.deepStrictEqual(sortRooms[0].apps, ["media-shelf", "guest-books", "no-version-app"], "stored order untouched");
assert.strictEqual(Store.versionTime(versionsFixture, "project-hub"), Date.parse("Dec 22, 2026"));
assert.strictEqual(Store.versionTime(versionsFixture, "nope"), null);
assert.strictEqual(Store.versionTime(null, "jot"), null);
assert.deepStrictEqual(Store.sortRoomsByLatest(sortRooms, null).map(function (r) { return r.id; }), ["media", "daily", "empty"], "no versions keeps stored order");
assert.deepStrictEqual(Store.sortIdsByLatest(["stamp-book", "jot", "x"], versionsFixture), ["jot", "stamp-book", "x"]);

// Real data: sorted rooms/apps are non-increasing by latest revision.
var realVersions = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "versions.json"), "utf8"));
var realSorted = Store.sortRoomsByLatest(Store.mergeLayout(building, [], ids), realVersions);
var roomLatest = realSorted.map(function (room) {
  var times = room.apps.map(function (id) { return Store.versionTime(realVersions, id); }).filter(function (x) { return x != null; });
  return times.length ? Math.max.apply(null, times) : -Infinity;
});
for (var i = 1; i < roomLatest.length; i += 1) assert.ok(roomLatest[i - 1] >= roomLatest[i], "rooms latest-first");
realSorted.forEach(function (room) {
  var times = room.apps.map(function (id) { return Store.versionTime(realVersions, id); });
  for (var j = 1; j < times.length; j += 1) {
    assert.ok((times[j - 1] == null ? -Infinity : times[j - 1]) >= (times[j] == null ? -Infinity : times[j]), room.id + " apps latest-first");
  }
});

// Collapsed rooms persist through cleanState/write/read and toggle both ways.
var collapsedState = Store.toggleCollapsedRoom(Store.cleanState(null), "daily");
assert.deepStrictEqual(collapsedState.collapsedRooms, ["daily"]);
collapsedState = Store.toggleCollapsedRoom(collapsedState, "media");
assert.deepStrictEqual(collapsedState.collapsedRooms, ["daily", "media"]);
collapsedState = Store.toggleCollapsedRoom(collapsedState, "daily");
assert.deepStrictEqual(collapsedState.collapsedRooms, ["media"]);
assert.deepStrictEqual(Store.cleanState({ collapsedRooms: ["daily", "daily", "BAD ID!", null] }).collapsedRooms, ["daily"]);
assert.deepStrictEqual(Store.cleanState({ collapsedRooms: "nope" }).collapsedRooms, []);
var mem = { data: {}, getItem: function (k) { return this.data[k] || null; }, setItem: function (k, v) { this.data[k] = v; } };
Store.writeState(collapsedState, mem);
assert.deepStrictEqual(Store.readState(mem).collapsedRooms, ["media"]);

console.log("hive store tests passed");
