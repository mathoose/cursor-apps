#!/usr/bin/env node
/**
 * File a Hive pull-request report into project-hub/feed.json.
 *
 *   node scripts/hive-report.js --title "..." --changed "..." --footer "Hive v1 · Dec 22, 2026"
 *   node scripts/hive-report.js --pr 538
 *   node scripts/hive-report.js --check
 *
 * Writes its own entry and leaves every other line of the feed as it was.
 * Follows the indent the file already uses.
 */
"use strict";

var fs = require("fs");
var path = require("path");

var ROOT = path.join(__dirname, "..");
var FEED = path.join(ROOT, "project-hub", "feed.json");

function arg(name, fallback) {
  var idx = process.argv.indexOf("--" + name);
  if (idx < 0) return fallback;
  var value = process.argv[idx + 1];
  if (!value || value.indexOf("--") === 0) return true;
  return value;
}

function hasFlag(name) {
  return process.argv.indexOf("--" + name) >= 0;
}

function todayStamp() {
  var now = new Date();
  var y = now.getFullYear();
  var m = String(now.getMonth() + 1).padStart(2, "0");
  var d = String(now.getDate()).padStart(2, "0");
  return y + "-" + m + "-" + d;
}

function detectIndent(text) {
  var after = String(text).split('"entries": [')[1] || "";
  var entry = after.match(/\n([ \t]+)\{/);
  if (entry) return entry[1];
  var match = String(text).match(/\n([ \t]+)"/);
  return match ? match[1] : " ";
}

function detectEol(text) {
  return String(text).indexOf("\r\n") >= 0 ? "\r\n" : "\n";
}

function jsonString(value) {
  return JSON.stringify(value == null ? "" : String(value));
}

function formatEntry(entry, indent, eol) {
  var inner = indent + indent;
  var inner2 = inner + indent;
  var lines = [
    indent + "{",
    inner + '"date": ' + jsonString(entry.date) + ",",
    inner + '"title": ' + jsonString(entry.title) + ",",
    inner + '"project": ' + jsonString(entry.project) + ",",
    inner + '"tags": [',
    inner2 + '"app",',
    inner2 + '"hive",',
    inner2 + '"hive-report"',
    inner + "],",
    inner + '"status": ' + jsonString(entry.status) + ",",
    inner + '"summary": ' + jsonString(entry.summary) + ",",
    inner + '"link": ' + jsonString(entry.link) + ",",
    inner + '"icon": ' + jsonString(entry.icon) + ",",
    inner + '"kind": "hive-report",',
    inner + '"changed": ' + jsonString(entry.changed) + ",",
    inner + '"needsYou": ' + jsonString(entry.needsYou) + ",",
    inner + '"footer": ' + jsonString(entry.footer) + ",",
    inner + '"pr": ' + (entry.pr == null ? "null" : String(Number(entry.pr))) + ",",
    inner + '"noteIds": [' + (entry.noteIds || []).map(jsonString).join(", ") + "]",
    indent + "}",
  ];
  return lines.join(eol);
}

function reportBlock(entry) {
  var needs = entry.needsYou ? entry.needsYou : "nothing";
  var notes = (entry.noteIds || []).length ? entry.noteIds.join(", ") : "none";
  return [
    "## Hive report",
    "",
    "- Changed: " + entry.changed,
    "- Needs you: " + needs,
    "- Footer: " + (entry.footer || "none"),
    "- Notes: " + notes,
    "- PR: " + (entry.pr == null ? "pending" : "#" + entry.pr),
    "",
  ].join("\n");
}

function readFeed() {
  return fs.readFileSync(FEED, "utf8");
}

function parseFeed(text) {
  var data = JSON.parse(text);
  if (!data || typeof data !== "object" || !Array.isArray(data.entries)) {
    throw new Error("feed.json is missing an entries array");
  }
  return data;
}

function checkFeed(text) {
  var data = parseFeed(text);
  var problems = [];
  data.entries.forEach(function (entry, index) {
    if (!entry || typeof entry !== "object") {
      problems.push("entry " + index + " is not an object");
      return;
    }
    if (!entry.title || !entry.date) problems.push("entry " + index + " is missing title or date");
    var tags = Array.isArray(entry.tags) ? entry.tags : [];
    if (entry.kind === "hive-report" || tags.indexOf("hive-report") >= 0) {
      if (!entry.changed && !entry.summary) problems.push("hive report " + index + " is missing changed/summary");
      if (entry.footer == null) problems.push("hive report " + index + " is missing footer");
    }
  });
  if (problems.length) {
    problems.forEach(function (line) { console.error(line); });
    process.exit(1);
  }
  console.log("feed ok · " + data.entries.length + " entries");
}

function insertEntry(text, entry) {
  var indent = detectIndent(text);
  var eol = detectEol(text);
  var marker = '"entries": [';
  var at = text.indexOf(marker);
  if (at < 0) throw new Error('feed.json is missing "entries": [');
  var insertAt = at + marker.length;
  var rest = text.slice(insertAt);
  var hasEntries = /\S/.test(rest.replace(/^\s*]/, ""));
  var block = eol + formatEntry(entry, indent, eol) + (hasEntries ? "," : "");
  var next = text.slice(0, insertAt) + block + rest;
  next = next.replace(/"updated":\s*"[^"]*"/, '"updated": "' + entry.date + '"');
  parseFeed(next);
  return next;
}

function setPr(text, pr, title) {
  var data = parseFeed(text);
  var target = null;
  data.entries.forEach(function (entry) {
    if (target) return;
    var tags = Array.isArray(entry.tags) ? entry.tags : [];
    var isReport = entry.kind === "hive-report" || tags.indexOf("hive-report") >= 0;
    if (!isReport) return;
    if (title && entry.title !== title) return;
    if (entry.pr == null || title) target = entry;
  });
  if (!target) throw new Error("no hive report waiting for a pull request number");
  var oldTitle = jsonString(target.title);
  var titleAt = text.indexOf('"title": ' + oldTitle);
  if (titleAt < 0) throw new Error("could not find the report title in feed.json");
  var sliceEnd = text.indexOf('"kind": "hive-report"', titleAt);
  if (sliceEnd < 0) sliceEnd = text.indexOf('"kind":"hive-report"', titleAt);
  if (sliceEnd < 0) throw new Error("could not find the report kind in feed.json");
  var blockEnd = text.indexOf("}", sliceEnd);
  var block = text.slice(titleAt, blockEnd);
  var updated = block.replace(/"pr":\s*null/, '"pr": ' + Number(pr));
  updated = updated.replace(/PR pending/g, "PR #" + Number(pr));
  if (updated === block && block.indexOf('"pr": ' + Number(pr)) < 0) {
    throw new Error("report already has a pull request number");
  }
  var next = text.slice(0, titleAt) + updated + text.slice(blockEnd);
  parseFeed(next);
  return { text: next, entry: Object.assign({}, target, { pr: Number(pr), summary: String(target.summary || "").replace(/PR pending/g, "PR #" + Number(pr)) }) };
}

function latestReport(text) {
  var data = parseFeed(text);
  for (var i = 0; i < data.entries.length; i += 1) {
    var entry = data.entries[i];
    var tags = Array.isArray(entry.tags) ? entry.tags : [];
    if (entry.kind === "hive-report" || tags.indexOf("hive-report") >= 0) return entry;
  }
  return null;
}

function main() {
  var text = readFeed();
  if (hasFlag("check")) {
    checkFeed(text);
    return;
  }
  if (hasFlag("print")) {
    var current = latestReport(text);
    if (!current) throw new Error("no hive report in the feed");
    process.stdout.write(reportBlock(current));
    return;
  }
  if (arg("pr") && arg("pr") !== true && !arg("title")) {
    var numbered = setPr(text, arg("pr"), arg("title") === true ? "" : arg("title", ""));
    fs.writeFileSync(FEED, numbered.text);
    process.stdout.write(reportBlock(numbered.entry));
    return;
  }

  var title = arg("title");
  var changed = arg("changed");
  if (!title || title === true || !changed || changed === true) {
    console.error("Need --title and --changed, or --pr N, or --check");
    process.exit(1);
  }
  var needsYou = arg("needs-you", "");
  if (needsYou === true) needsYou = "";
  if (/^\s*merge\b/i.test(needsYou)) {
    console.error("Needs you must not say merge when the agent merges the pull request.");
    process.exit(1);
  }
  var footer = arg("footer", "");
  if (footer === true) footer = "";
  var noteIds = String(arg("note", "") === true ? "" : arg("note", ""))
    .split(",")
    .map(function (id) { return id.trim(); })
    .filter(function (id) { return /^n-[a-z0-9]{5}$/.test(id); });
  var pr = arg("pr");
  var entry = {
    date: todayStamp(),
    title: String(title),
    project: String(arg("project", "hive") === true ? "hive" : arg("project", "hive")),
    status: String(arg("status", "report") === true ? "report" : arg("status", "report")),
    summary: String(changed) + " Needs you: " + (needsYou || "nothing") + ". Footer: " + (footer || "none") + ". " + (pr && pr !== true ? "PR #" + pr : "PR pending") + ".",
    link: String(arg("link", "https://mathoose.github.io/cursor-apps/hive/") === true ? "https://mathoose.github.io/cursor-apps/hive/" : arg("link", "https://mathoose.github.io/cursor-apps/hive/")),
    icon: "svg:hive",
    changed: String(changed),
    needsYou: String(needsYou || ""),
    footer: String(footer || ""),
    pr: pr && pr !== true ? Number(pr) : null,
    noteIds: noteIds,
  };
  var next = insertEntry(text, entry);
  fs.writeFileSync(FEED, next);
  process.stdout.write(reportBlock(entry));
}

if (require.main === module) {
  try {
    main();
  } catch (err) {
    console.error(err && err.message ? err.message : err);
    process.exit(1);
  }
}

module.exports = {
  detectIndent: detectIndent,
  insertEntry: insertEntry,
  setPr: setPr,
  reportBlock: reportBlock,
};
