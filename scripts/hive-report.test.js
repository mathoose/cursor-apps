#!/usr/bin/env node
"use strict";

var assert = require("assert");
var fs = require("fs");
var path = require("path");
var report = require("./hive-report.js");

var feedPath = path.join(__dirname, "..", "project-hub", "feed.json");
var original = fs.readFileSync(feedPath, "utf8");
var linesBefore = original.split(/\n/);

var entry = {
  date: "2026-12-22",
  title: "Hive report test",
  project: "hive",
  status: "report",
  summary: "Test only. Needs you: nothing. Footer: Hive v1 · Dec 22, 2026. PR pending.",
  link: "https://mathoose.github.io/cursor-apps/hive/",
  icon: "svg:hive",
  changed: "Test only.",
  needsYou: "",
  footer: "Hive v1 · Dec 22, 2026",
  pr: null,
  noteIds: ["n-4k2p9"],
};

var inserted = report.insertEntry(original, entry);
JSON.parse(inserted);
var linesAfter = inserted.split(/\n/);
var kept = 0;
linesBefore.forEach(function (line) {
  if (line.indexOf('"updated":') >= 0) return;
  if (linesAfter.indexOf(line) >= 0) kept += 1;
});
assert.ok(kept >= linesBefore.length - 2, "other feed lines stay");
assert.ok(inserted.indexOf("Hive report test") >= 0);
assert.ok(inserted.indexOf("n-4k2p9") >= 0);

var numbered = report.setPr(inserted, 538, "Hive report test");
assert.ok(numbered.text.indexOf('"pr": 538') >= 0);
assert.ok(report.reportBlock(numbered.entry).indexOf("Needs you: nothing") >= 0);

console.log("hive report tests passed");
