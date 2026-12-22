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

console.log("hive store tests passed");
