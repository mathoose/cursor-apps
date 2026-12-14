"use strict";

var assert = require("assert");
var fs = require("fs");
var path = require("path");
var L = require("./logic.js");

var onePiece = L.prepareSeries(JSON.parse(fs.readFileSync(path.join(__dirname, "data/one-piece.json"), "utf8")));
var left = L.prepareSeries(JSON.parse(fs.readFileSync(path.join(__dirname, "data/left-reckoning.json"), "utf8")));

function chapters() {
  return onePiece.rows.filter(function (row) { return row.type === "chapter"; });
}

var nums = chapters().map(function (row) { return row.number; });
assert.deepStrictEqual(nums, Array.from({ length: 57 }, function (_, i) { return 1145 + i; }));

chapters().forEach(function (row) {
  var youtube = row.links.filter(function (link) { return /youtube\.com\/watch\?v=/.test(link.url); });
  assert.ok(youtube.length, "chapter " + row.number + " needs a reaction link");
  youtube.forEach(function (link) {
    assert.ok(/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/.test(link.url), link.url);
  });
  assert.strictEqual(new Date(row.date + "T12:00:00Z").getUTCDay(), 0, row.date);
  assert.strictEqual(new Date(row.dateJp + "T12:00:00Z").getUTCDay(), 1, row.dateJp);
});

var byNum = {};
chapters().forEach(function (row) { byNum[row.number] = row; });
for (var n = 1146; n <= 1151; n++) {
  assert.ok(byNum[n].links.some(function (link) { return link.url === "https://www.youtube.com/watch?v=cCrN3Wii7VA"; }));
  assert.strictEqual(byNum[n].rangeLabel, "1146–1151");
}
assert.strictEqual(byNum[1174].links.filter(function (link) { return /youtube/.test(link.url); }).length, 2);
assert.strictEqual(byNum[1201].title, "Shuri");
assert.strictEqual(byNum[1201].date, "2026-12-06");
assert.strictEqual(byNum[1201].links[0].url, "https://mangaplus.shueisha.co.jp/viewer/1031265");
assert.strictEqual(byNum[1201].links[0].label, "Read");
assert.strictEqual(byNum[1145].links[0].url, "https://mangaplus.shueisha.co.jp/viewer/1024169");
assert.ok(byNum[1201].links.some(function (link) { return link.url.indexOf("youtube.com/watch?v=") !== -1; }));
chapters().forEach(function (row) {
  assert.ok(row.links.some(function (link) {
    return link.label === "Read" && /^https:\/\/mangaplus\.shueisha\.co\.jp\/viewer\/\d+$/.test(link.url);
  }), "chapter " + row.number + " needs a MANGA Plus chapter link");
});
assert.strictEqual(onePiece.headerLink.url, "https://mangaplus.shueisha.co.jp/titles/100020");

var breakDates = onePiece.rows.filter(function (row) { return row.type === "break"; }).map(function (row) { return row.dateJp; });
assert.ok(breakDates.indexOf("2025-04-14") !== -1);
assert.ok(breakDates.indexOf("2025-05-05") !== -1);
assert.ok(breakDates.indexOf("2026-11-16") !== -1);
assert.ok(breakDates.indexOf("2026-12-14") !== -1);
var ids = onePiece.rows.map(function (row) { return row.id; });
assert.strictEqual(ids.length, new Set(ids).size);
var nov = onePiece.rows.filter(function (row) { return row.dateJp === "2026-11-16"; });
assert.deepStrictEqual(nov.map(function (row) { return row.id; }), [
  "op-break-2026-11-16",
  "op-yt-BuSHLqQVQkM",
  "op-yt-Qb1WKOP6qZY",
]);

var fresh = L.emptyState();
assert.strictEqual(L.stats(onePiece, fresh).behind, 57);
assert.strictEqual(L.stats(onePiece, fresh).caughtUp, 1144);
assert.strictEqual(L.nextUp(onePiece, fresh).id, "op-ch-1145");

var watching = L.markWatching(fresh, "op-ch-1145");
assert.strictEqual(L.entry(watching, "op-ch-1145").status, "watching");
assert.strictEqual(L.nextUp(onePiece, watching).id, "op-ch-1145");
var done = L.setDone(watching, "op-ch-1145", true);
assert.strictEqual(L.entry(done, "op-ch-1145").status, "done");
assert.strictEqual(L.markWatching(done, "op-ch-1145"), done);
assert.strictEqual(L.stats(onePiece, done).caughtUp, 1145);
assert.strictEqual(L.stats(onePiece, done).behind, 56);
assert.strictEqual(L.nextUp(onePiece, done).id, "op-ch-1146");

var noted = L.setNote(done, "op-break-2025-04-14", "hiatus week");
assert.strictEqual(L.entry(noted, "op-break-2025-04-14").note, "hiatus week");
assert.strictEqual(L.entry(noted, "op-ch-1145").status, "done");

var hidden = L.setArchived(noted, "op-ch-1146", true);
assert.ok(!L.visibleRows(onePiece, hidden).some(function (row) { return row.id === "op-ch-1146"; }));
assert.strictEqual(L.nextUp(onePiece, hidden).id, "op-ch-1147");
var shown = L.setShowArchived(hidden, true);
assert.ok(L.visibleRows(onePiece, shown).some(function (row) { return row.id === "op-ch-1146"; }));

var older = L.normalizeState({
  rows: { "op-ch-1145": { status: "watching", note: "", archived: false, at: "2026-01-01T00:00:00.000Z" } },
});
var newer = L.normalizeState({
  rows: { "op-ch-1145": { status: "done", note: "kept", archived: false, at: "2026-06-01T00:00:00.000Z" } },
});
var merged = L.mergeState(older, newer);
assert.strictEqual(L.entry(merged, "op-ch-1145").status, "done");
assert.strictEqual(L.entry(merged, "op-ch-1145").note, "kept");
var keepLocal = L.mergeState(newer, older);
assert.strictEqual(L.entry(keepLocal, "op-ch-1145").status, "done");
assert.strictEqual(L.entry(keepLocal, "op-ch-1145").note, "kept");

var podcast = L.prepareSeries({
  id: "left-reckoning",
  title: "Left Reckoning",
  kind: "podcast",
  filterTypes: [{ id: "postgame", label: "Postgames" }, { id: "sunday", label: "Sunday" }],
  rows: [
    { id: "lr-212", type: "main", number: 212, title: "Farm report", date: "2025-03-20", youtube: "CwMbQlNX7Mw" },
    { id: "lr-212-post", type: "postgame", parentId: "lr-212", title: "Postgame 212", youtube: "https://www.youtube.com/watch?v=abc12345678" },
    { id: "lr-sun", type: "sunday", title: "Sunday show", patreon: "https://www.patreon.com/leftreckoning/posts/1" },
  ],
});
assert.strictEqual(podcast.rows[0].links[0].url, "https://www.youtube.com/watch?v=CwMbQlNX7Mw");
assert.strictEqual(podcast.rows[2].links[0].label, "Patreon");
assert.strictEqual(podcast.rows[2].links[0].marksWatching, false);
assert.strictEqual(podcast.rows[0].links[0].marksWatching, true);
assert.strictEqual(podcast.rows[1].parentId, "lr-212");
var filtered = L.toggleType(L.emptyState(), "left-reckoning", "postgame");
var visible = L.visibleRows(podcast, filtered).map(function (row) { return row.id; });
assert.deepStrictEqual(visible, ["lr-212", "lr-sun"]);
assert.strictEqual(L.nextUp(podcast, L.emptyState()).id, "lr-212");
assert.strictEqual(left.placeholder, false);
assert.strictEqual(left.rows.length, 190);
assert.strictEqual(left.rows.filter(function (row) { return row.links.some(function (link) { return link.marksWatching; }); }).length, 158);
assert.ok(left.rows.every(function (row) {
  return row.links.filter(function (link) { return link.label === "Patreon"; }).every(function (link) { return link.marksWatching === false; });
}));
var underParent = left.rows.find(function (row) { return row.id === "125183742"; });
assert.strictEqual(underParent.type, "postgame");
assert.strictEqual(underParent.parentId, "125183543");
assert.strictEqual(left.rows[0].id, "124679324");
assert.strictEqual(left.rows[0].parentId, "");
assert.strictEqual(left.keepUp.length, 4);
assert.strictEqual(left.keepUp[0].role, "Latest main");
assert.ok(/Tuesday/i.test(left.panels.map(function (panel) { return panel.text; }).join(" ")));
assert.strictEqual(left.readingGroups.groups.length, 3);
assert.strictEqual(L.stats(left, L.emptyState()).behind, 190);
assert.strictEqual(L.nextUp(left, L.emptyState()).id, "124679324");
var hideSunday = L.toggleType(L.emptyState(), "left-reckoning", "sunday");
assert.ok(!L.visibleRows(left, hideSunday).some(function (row) { return row.type === "sunday"; }));

var noLink = L.prepareSeries({
  id: "demo",
  title: "Demo",
  kind: "manga",
  position: { unit: "chapter", label: "Ch", caughtUp: 1, latest: 2 },
  rows: [{ id: "demo-2", type: "chapter", number: 2, title: "Missing", date: "2026-01-04", links: [] }],
});
assert.strictEqual(noLink.rows[0].links.length, 0);

console.log("logic tests passed");
