#!/usr/bin/env node
/*
 * Checks things-to-do/events.json after a refresh.
 *
 *   node things-to-do/check-events.js
 *
 * Fails if a day is older than the file's "updated" date, if an event is
 * missing a source URL, if a neighborhood sits outside the walking circle,
 * or if a pin is missing or outside the shared Philadelphia walking map.
 */
"use strict";

var fs = require("fs");
var path = require("path");

var file = path.join(__dirname, "events.json");
var data = JSON.parse(fs.readFileSync(file, "utf8"));
var problems = [];

var AREAS = [
  "center city",
  "old city",
  "rittenhouse",
  "south street",
  "queen village",
  "bella vista",
  "passyunk",
  "south philly",
  "fairmount",
  "spring garden",
  "callowhill",
  "northern liberties",
  "fishtown",
  "temple",
  "university city",
  "waterfront",
  "penn's landing",
  "penn’s landing",
  "franklin square",
  "logan square",
  "avenue of the arts",
  "city hall",
  "love park",
  "dilworth"
];

var REQUIRED = ["id", "title", "tags", "start", "end", "hours", "price", "venue", "address", "neighborhood", "website", "source", "blurb", "lat", "lng"];
// Same box as html-features/philly-walk-map.
var PIN_BOX = { south: 39.878, north: 39.992, west: -75.222, east: -75.114 };

function isUrl(value) {
  return typeof value === "string" && /^https?:\/\/\S+$/.test(value);
}

function sourceUrl(ev) {
  if (!ev || ev.source == null) return "";
  if (typeof ev.source === "string") return ev.source;
  return ev.source.url || "";
}

if (!/^\d{4}-\d{2}-\d{2}$/.test(data.updated || "")) {
  problems.push("top-level updated must be YYYY-MM-DD");
}

if (!Array.isArray(data.days) || !data.days.length) problems.push("days[] is empty");

var seenDates = {};
(data.days || []).forEach(function (day, index) {
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day.date || "")) {
    problems.push("day " + index + " needs a YYYY-MM-DD date");
    return;
  }
  if (seenDates[day.date]) problems.push("duplicate day " + day.date);
  seenDates[day.date] = true;
  if (data.updated && day.date < data.updated) {
    problems.push(day.date + " is before updated " + data.updated + " — drop past days");
  }
  if (index > 0 && data.days[index - 1].date > day.date) {
    problems.push(day.date + " is out of order");
  }
  if (day.city && day.city !== "Philadelphia") {
    problems.push(day.date + " is outside Philadelphia");
  }
  if (!Array.isArray(day.events) || !day.events.length) {
    problems.push(day.date + " has no events");
    return;
  }
  var ids = {};
  day.events.forEach(function (ev) {
    var name = (ev && ev.id) || "(missing id)";
    var where = day.date + " " + name;
    REQUIRED.forEach(function (key) {
      var value = key === "source" ? sourceUrl(ev) : ev && ev[key];
      if (value == null || value === "" || (key === "tags" && (!Array.isArray(value) || !value.length))) {
        problems.push(where + " missing " + key);
      }
    });
    if (ids[name]) problems.push(where + " duplicate id");
    ids[name] = true;
    if (!isUrl(ev && ev.website)) problems.push(where + " website is not an http(s) URL");
    if (!isUrl(sourceUrl(ev))) problems.push(where + " source is not an http(s) URL");
    if (ev && ev.ticketsUrl && !isUrl(ev.ticketsUrl)) problems.push(where + " ticketsUrl is not an http(s) URL");
    var hay = String(ev && ev.neighborhood || "").toLowerCase();
    if (!AREAS.some(function (area) { return hay.indexOf(area) !== -1; })) {
      problems.push(where + " neighborhood is outside the walking circle: " + (ev && ev.neighborhood));
    }
    if (ev && String(ev.start || "").slice(0, 10) !== day.date) {
      problems.push(where + " start date does not match the day");
    }
    if (ev && (typeof ev.lat !== "number" || typeof ev.lng !== "number" ||
        ev.lat < PIN_BOX.south || ev.lat > PIN_BOX.north ||
        ev.lng < PIN_BOX.west || ev.lng > PIN_BOX.east)) {
      problems.push(where + " pin is outside the Philadelphia walking map");
    }
  });
});

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}

var count = data.days.reduce(function (sum, day) { return sum + day.events.length; }, 0);
console.log("events.json ok (" + data.days.length + " days, " + count + " events, updated " + data.updated + ").");
