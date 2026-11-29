"use strict";

var assert = require("assert");
var L = require("./logic.js");

function match(partial) {
  return {
    id: partial.id,
    comp: partial.comp || "pl",
    kickoff: partial.kickoff,
    sourceMonth: L.sourceMonth(partial.kickoff),
    timeValid: true,
    state: partial.state || "post",
    statusName: partial.statusName || "STATUS_FULL_TIME",
    voided: !!partial.voided,
    label: partial.label || "FT",
    home: partial.home,
    away: partial.away,
  };
}

function side(id, name, score) {
  return { id: String(id), name: name, full: name, abbr: name.slice(0, 3).toUpperCase(), logo: "", color: "", score: score };
}

var arsenal = "359";
var city = "382";
var liverpool = "364";
var everton = "368";

var now = Date.parse("2026-11-29T06:00:00Z");

var fixtures = [
  match({
    id: "1",
    kickoff: "2026-10-01T15:00:00Z",
    home: side(arsenal, "Arsenal", 2),
    away: side(everton, "Everton", 0),
  }),
  match({
    id: "2",
    kickoff: "2026-10-18T15:00:00Z",
    home: side("393", "Nottm Forest", 0),
    away: side(arsenal, "Arsenal", 1),
  }),
  match({
    id: "3",
    kickoff: "2026-10-24T14:00:00Z",
    home: side(arsenal, "Arsenal", 1),
    away: side(liverpool, "Liverpool", 1),
  }),
  match({
    id: "4",
    kickoff: "2026-11-01T16:30:00Z",
    home: side(liverpool, "Liverpool", 0),
    away: side(arsenal, "Arsenal", 0),
  }),
  match({
    id: "5",
    kickoff: "2026-11-08T15:00:00Z",
    home: side(arsenal, "Arsenal", 0),
    away: side("366", "Sunderland", 1),
  }),
  match({
    id: "6",
    kickoff: "2026-11-21T17:30:00Z",
    home: side("361", "Newcastle", 1),
    away: side(arsenal, "Arsenal", 2),
  }),
  match({
    id: "7",
    kickoff: "2026-11-29T16:30:00Z",
    state: "pre",
    label: "",
    home: side(arsenal, "Arsenal", null),
    away: side(city, "Man City", null),
  }),
  match({
    id: "8",
    kickoff: "2026-12-06T16:30:00Z",
    state: "pre",
    home: side(everton, "Everton", null),
    away: side(arsenal, "Arsenal", null),
  }),
  match({
    id: "9",
    comp: "ucl",
    kickoff: "2026-11-25T20:00:00Z",
    home: side(arsenal, "Arsenal", 3),
    away: side("86", "Bayern", 1),
  }),
  match({
    id: "10",
    kickoff: "2026-12-20T15:00:00Z",
    state: "pre",
    home: side("360", "Man Utd", null),
    away: side(liverpool, "Liverpool", null),
  }),
  match({
    id: "11",
    kickoff: "2026-11-22T16:30:00Z",
    voided: true,
    state: "pre",
    statusName: "STATUS_POSTPONED",
    home: side(arsenal, "Arsenal", null),
    away: side("363", "Chelsea", null),
  }),
];

assert.deepStrictEqual(L.formFor(fixtures, arsenal, "pl"), ["W", "D", "D", "L", "W"]);
assert.deepStrictEqual(L.formFor(fixtures, arsenal, "ucl"), ["W"]);
assert.strictEqual(L.formFor(fixtures, city, "pl").length, 0);

var scheduled = L.normalizeEvent({
  id: 401,
  date: "2026-11-29T16:30Z",
  competitions: [{
    timeValid: true,
    status: { displayClock: "0'", type: { state: "pre", name: "STATUS_SCHEDULED", shortDetail: "Scheduled", completed: false } },
    competitors: [
      { homeAway: "home", score: "0", team: { id: "359", shortDisplayName: "Arsenal", abbreviation: "ARS" } },
      { homeAway: "away", score: "0", team: { id: "382", displayName: "Manchester City", abbreviation: "MNC", color: "6CABDD" } },
    ],
  }],
}, "pl");
assert.strictEqual(scheduled.home.score, null);
assert.strictEqual(scheduled.away.score, null);
assert.strictEqual(scheduled.away.name, "Manchester City");
assert.strictEqual(scheduled.away.color, "#6cabdd");
assert.strictEqual(scheduled.sourceMonth, "202611");
assert.strictEqual(L.isClash(scheduled), true);

var live = L.normalizeEvent({
  id: 402,
  date: "2026-11-29T16:30Z",
  competitions: [{
    status: { displayClock: "67'", type: { state: "in", name: "STATUS_IN_PROGRESS", shortDetail: "67'" } },
    competitors: [
      { homeAway: "home", score: "1", team: { id: "359", shortDisplayName: "Arsenal" } },
      { homeAway: "away", score: "1", team: { id: "382", shortDisplayName: "Man City" } },
    ],
  }],
}, "pl");
assert.strictEqual(live.state, "in");
assert.strictEqual(live.label, "67'");
assert.strictEqual(live.home.score, 1);

var postponed = L.normalizeEvent({
  id: 403,
  date: "2026-12-01T15:00Z",
  competitions: [{
    status: { type: { state: "post", name: "STATUS_POSTPONED", shortDetail: "Postponed", completed: true } },
    competitors: [
      { homeAway: "home", score: "0", team: { id: "359", shortDisplayName: "Arsenal" } },
      { homeAway: "away", score: "0", team: { id: "363", shortDisplayName: "Chelsea" } },
    ],
  }],
}, "pl");
assert.strictEqual(postponed.voided, true);
assert.strictEqual(postponed.home.score, null);
assert.strictEqual(L.finishedWithScore(postponed), false);

var club = L.selectMatches(fixtures, { now: now, comp: "all", team: arsenal });
assert.deepStrictEqual(club.map(function (row) { return row.id; }), ["2", "3", "4", "5", "6", "11", "9", "7", "8"]);
assert.strictEqual(club.filter(function (row) { return row.id === "7"; }).length, 1);

var big6 = L.selectMatches(fixtures, { now: now, comp: "pl", team: "big6" });
var clashRows = big6.filter(function (row) { return row.id === "7"; });
assert.strictEqual(clashRows.length, 1);
assert.strictEqual(L.isClash(clashRows[0]), true);
assert.ok(big6.every(function (row) { return L.big6Count(row) > 0; }));
assert.ok(!big6.some(function (row) { return row.id === "10"; }));

var allRows = L.selectMatches(fixtures, { now: now, comp: "all", team: "all" });
assert.ok(allRows.some(function (row) { return row.id === "7"; }));
assert.ok(!allRows.some(function (row) { return row.id === "1"; }));

assert.strictEqual(L.dayKey("2026-11-29T16:30:00Z", "America/New_York"), "2026-11-29");
assert.strictEqual(L.formatTime("2026-11-29T16:30:00Z", "America/New_York", "en-US").replace(/\s+/g, " "), "11:30 AM");
assert.strictEqual(L.formatTime("2026-11-29T12:00:00Z", "America/New_York", "en-US").replace(/\s+/g, " "), "7:00 AM");
assert.strictEqual(L.dayKey("2026-11-30T03:30:00Z", "America/New_York"), "2026-11-29");
assert.strictEqual(L.formatTime("2026-11-30T03:30:00Z", "America/New_York", "en-US").replace(/\s+/g, " "), "10:30 PM");

var headingNow = Date.parse("2026-11-29T15:00:00Z");
assert.strictEqual(L.dayHeading("2026-11-29", headingNow, "America/New_York"), "Today");
assert.strictEqual(L.dayHeading("2026-11-30", headingNow, "America/New_York"), "Tomorrow");
assert.strictEqual(L.dayHeading("2026-11-28", headingNow, "America/New_York"), "Yesterday");
assert.strictEqual(L.dayHeading("2026-12-01", headingNow, "America/New_York"), "Tue, Dec 1");

var groups = L.groupByDay([
  match({ id: "late", kickoff: "2026-11-30T03:30:00Z", state: "pre", home: side(arsenal, "Arsenal", null), away: side(city, "Man City", null) }),
], "America/New_York");
assert.strictEqual(groups[0].key, "2026-11-29");

assert.deepStrictEqual(L.monthsFor("pl", new Date("2026-11-29T06:00:00Z")), ["202610", "202611", "202612", "202701"]);
assert.deepStrictEqual(L.monthsFor("ucl", new Date("2026-11-29T06:00:00Z")), ["202609", "202610", "202611", "202612", "202701"]);

var kept = L.applyMonthUpdates([
  match({ id: "old-oct", kickoff: "2026-10-02T15:00:00Z", home: side(arsenal, "Arsenal", 1), away: side(everton, "Everton", 0) }),
  match({ id: "old-nov", kickoff: "2026-11-02T15:00:00Z", home: side(arsenal, "Arsenal", 1), away: side(everton, "Everton", 0) }),
], [{
  key: "pl:202611",
  matches: [match({ id: "new-nov", kickoff: "2026-11-09T15:00:00Z", home: side(arsenal, "Arsenal", 2), away: side(city, "Man City", 2) })],
}]);
assert.deepStrictEqual(kept.map(function (row) { return row.id; }).sort(), ["new-nov", "old-oct"]);

var overlaid = L.overlayMatches([live], [Object.assign({}, live, { state: "post", label: "FT", home: Object.assign({}, live.home, { score: 2 }) })]);
assert.strictEqual(overlaid.length, 1);
assert.strictEqual(overlaid[0].state, "post");
assert.strictEqual(overlaid[0].home.score, 2);

var soon = match({
  id: "soon",
  kickoff: new Date(now + 60 * 1000).toISOString(),
  state: "pre",
  home: side(arsenal, "Arsenal", null),
  away: side(city, "Man City", null),
});
assert.strictEqual(L.needsLivePoll([soon], now), true);
assert.strictEqual(L.needsLivePoll(fixtures, now), false);
assert.deepStrictEqual(L.livePollTargets([live], Date.parse("2026-11-29T17:00:00Z")), [{ comp: "pl", dates: "20261129" }]);

assert.strictEqual(L.sanitizeColor("##B5E7CE"), "#b5e7ce");
assert.deepStrictEqual(L.parsePrefs('{"favoriteId":"359"}'), { version: 1, favoriteId: "359" });
assert.strictEqual(L.parsePrefs('{"favoriteId":"ars"}').favoriteId, null);
assert.strictEqual(L.parsePrefs("nope").favoriteId, null);

var table = L.extractStandings({
  season: { year: 2026 },
  children: [{
    name: "League Phase",
    standings: {
      entries: [
        { team: { id: "359", shortDisplayName: "Arsenal" }, stats: [{ name: "rank", displayValue: "1" }, { name: "points", displayValue: "28" }, { name: "gamesPlayed", displayValue: "11" }, { name: "pointDifferential", displayValue: "+10" }], note: { description: "Champions League", color: "#81D6AC" } },
        { team: { id: "86", shortDisplayName: "Bayern" }, stats: [{ name: "rank", displayValue: "2" }, { name: "points", displayValue: "20" }], note: { description: "Europa League", color: "##B5E7CE" } },
      ],
    },
  }],
}, "pl");
assert.strictEqual(table.season, "2026–27");
assert.strictEqual(table.rows[0].noteColor, "#81d6ac");
assert.strictEqual(table.rows[1].noteColor, "#b5e7ce");
assert.strictEqual(table.rows[0].points, "28");

assert.deepStrictEqual(L.changedScores(
  [match({ id: "g", kickoff: "2026-11-29T16:30:00Z", state: "in", home: side(arsenal, "Arsenal", 0), away: side(city, "Man City", 0) })],
  [match({ id: "g", kickoff: "2026-11-29T16:30:00Z", state: "in", home: side(arsenal, "Arsenal", 1), away: side(city, "Man City", 0) })]
), ["g:home"]);
assert.deepStrictEqual(L.changedScores(
  [match({ id: "g", kickoff: "2026-11-29T16:30:00Z", state: "pre", home: side(arsenal, "Arsenal", null), away: side(city, "Man City", null) })],
  [match({ id: "g", kickoff: "2026-11-29T16:30:00Z", state: "in", home: side(arsenal, "Arsenal", 0), away: side(city, "Man City", 0) })]
), []);
assert.deepStrictEqual(L.changedScores([], [match({ id: "g", kickoff: "2026-11-29T16:30:00Z", home: side(arsenal, "Arsenal", 2), away: side(city, "Man City", 1) })]), []);

var stamp = Date.parse("2026-11-29T18:00:00Z");
assert.strictEqual(L.updatedLabel(stamp, stamp + 12000, {}), "Updated 12s ago");
assert.strictEqual(L.updatedLabel(stamp, stamp + 400, {}), "Updated just now");
assert.strictEqual(L.updatedLabel(stamp, stamp + 90000, { live: true }), "Live · Updated 1 min ago");
assert.strictEqual(L.updatedLabel(stamp, stamp + 45000, { failed: true }), "Couldn’t refresh · Updated 45s ago");
assert.strictEqual(L.updatedLabel(0, stamp, { failed: true }), "Couldn’t refresh");

assert.strictEqual(L.recentResults(fixtures, arsenal, "pl").length, 5);
assert.strictEqual(L.recentResults(fixtures, arsenal, "pl")[4].result, "W");
assert.strictEqual(L.upcomingFor(fixtures, arsenal, now, 6)[0].id, "7");

console.log("footy-fixtures logic tests ok");
