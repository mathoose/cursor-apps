(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.FootyLogic = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var BIG6 = [
    { id: "359", name: "Arsenal" },
    { id: "363", name: "Chelsea" },
    { id: "364", name: "Liverpool" },
    { id: "382", name: "Man City" },
    { id: "360", name: "Man Utd" },
    { id: "367", name: "Spurs" },
  ];

  var BIG6_IDS = {};
  BIG6.forEach(function (team) { BIG6_IDS[team.id] = true; });

  var COMPS = {
    pl: { id: "pl", espn: "eng.1", label: "Premier League", short: "PL" },
    ucl: { id: "ucl", espn: "uefa.champions", label: "Champions League", short: "UCL" },
  };

  var RESULT_WINDOW_MS = 10 * 24 * 60 * 60 * 1000;
  var UPCOMING_WINDOW_MS = 16 * 24 * 60 * 60 * 1000;
  var LIVE_BEFORE_MS = 2 * 60 * 1000;
  var LIVE_AFTER_MS = 130 * 60 * 1000;

  function scoreNumber(raw) {
    if (raw == null || raw === "") return null;
    if (typeof raw === "number") return isFinite(raw) ? raw : null;
    if (typeof raw === "string") {
      var text = raw.trim();
      if (!text) return null;
      var parsed = Number(text);
      return isNaN(parsed) ? null : parsed;
    }
    if (typeof raw === "object") {
      if (raw.displayValue != null && String(raw.displayValue).trim() !== "") {
        var fromDisplay = Number(raw.displayValue);
        if (!isNaN(fromDisplay)) return fromDisplay;
      }
      if (typeof raw.value === "number" && isFinite(raw.value)) return raw.value;
    }
    return null;
  }

  function sanitizeColor(raw) {
    if (!raw) return "";
    var hex = String(raw).replace(/[^0-9a-fA-F]/g, "");
    if (hex.length === 3 || hex.length === 6) return "#" + hex.toLowerCase();
    return "";
  }

  function isVoidStatus(name) {
    return /POSTPON|CANCEL|ABANDON|SUSPEND|FORFEIT/.test(String(name || ""));
  }

  function sourceMonth(iso) {
    if (!iso || String(iso).length < 7) return "";
    return String(iso).slice(0, 4) + String(iso).slice(5, 7);
  }

  function statusLabel(type, status, state, voided) {
    var shortDetail = (type && type.shortDetail) || "";
    var clock = (status && status.displayClock) || "";
    if (voided) return shortDetail || "Postponed";
    if (state === "in") {
      if (shortDetail && shortDetail !== "In Progress") return shortDetail;
      if (clock && clock !== "0'") return clock;
      return "Live";
    }
    if (state === "post") {
      if (shortDetail && shortDetail.length <= 8) return shortDetail;
      return "FT";
    }
    return "";
  }

  function sideFrom(competitor) {
    var team = (competitor && competitor.team) || {};
    return {
      id: team.id == null ? "" : String(team.id),
      name: team.shortDisplayName || team.displayName || team.abbreviation || "Team",
      full: team.displayName || team.shortDisplayName || "Team",
      abbr: team.abbreviation || "",
      logo: team.logo || ((team.logos && team.logos[0] && team.logos[0].href) || ""),
      color: sanitizeColor(team.color),
      score: scoreNumber(competitor.score),
    };
  }

  function normalizeEvent(event, comp) {
    if (!event || event.id == null) return null;
    var competition = (event.competitions && event.competitions[0]) || {};
    var status = competition.status || event.status || {};
    var type = status.type || {};
    var state = type.state || "pre";
    var home = null;
    var away = null;
    (competition.competitors || []).forEach(function (competitor) {
      var side = sideFrom(competitor);
      if (competitor.homeAway === "home") home = side;
      else if (competitor.homeAway === "away") away = side;
    });
    if (!home || !away || !home.id || !away.id) return null;
    var voided = isVoidStatus(type.name);
    var showScore = !voided && (state === "in" || state === "post");
    var kickoff = event.date || competition.startDate || competition.date || "";
    return {
      id: comp + ":" + String(event.id),
      comp: comp,
      kickoff: kickoff,
      sourceMonth: sourceMonth(kickoff),
      timeValid: competition.timeValid !== false,
      state: state,
      statusName: type.name || "",
      voided: voided,
      label: statusLabel(type, status, state, voided),
      home: {
        id: home.id,
        name: home.name,
        full: home.full,
        abbr: home.abbr,
        logo: home.logo,
        color: home.color,
        score: showScore ? home.score : null,
      },
      away: {
        id: away.id,
        name: away.name,
        full: away.full,
        abbr: away.abbr,
        logo: away.logo,
        color: away.color,
        score: showScore ? away.score : null,
      },
    };
  }

  function finishedWithScore(match) {
    return !!(
      match &&
      match.state === "post" &&
      !match.voided &&
      match.home &&
      match.away &&
      match.home.score != null &&
      match.away.score != null
    );
  }

  function involves(match, teamId) {
    return !!(match && (match.home.id === teamId || match.away.id === teamId));
  }

  function resultFor(match, teamId) {
    if (!finishedWithScore(match) || !involves(match, teamId)) return null;
    var mine = match.home.id === teamId ? match.home.score : match.away.score;
    var opp = match.home.id === teamId ? match.away.score : match.home.score;
    if (mine > opp) return "W";
    if (mine < opp) return "L";
    return "D";
  }

  function byKickoff(a, b) {
    return Date.parse(a.kickoff) - Date.parse(b.kickoff);
  }

  function formFor(matches, teamId, comp) {
    var rows = (matches || []).filter(function (match) {
      return match.comp === comp && involves(match, teamId) && finishedWithScore(match);
    });
    rows.sort(byKickoff);
    return rows.slice(-5).map(function (match) { return resultFor(match, teamId); });
  }

  function recentResults(matches, teamId, comp) {
    var rows = (matches || []).filter(function (match) {
      return match.comp === comp && involves(match, teamId) && finishedWithScore(match);
    });
    rows.sort(byKickoff);
    return rows.slice(-5).map(function (match) {
      var home = match.home.id === teamId;
      var opp = home ? match.away : match.home;
      var mine = home ? match.home.score : match.away.score;
      var theirs = home ? match.away.score : match.home.score;
      return {
        result: resultFor(match, teamId),
        score: mine + "–" + theirs,
        opponent: opp.name,
        place: home ? "H" : "A",
        kickoff: match.kickoff,
        comp: match.comp,
      };
    });
  }

  function upcomingFor(matches, teamId, now, limit) {
    return (matches || []).filter(function (match) {
      if (!involves(match, teamId) || match.voided) return false;
      if (match.state === "post") return false;
      return Date.parse(match.kickoff) >= now - 60 * 1000;
    }).sort(byKickoff).slice(0, limit || 3);
  }

  function isBig6(id) {
    return !!BIG6_IDS[String(id || "")];
  }

  function big6Count(match) {
    if (!match) return 0;
    return (isBig6(match.home.id) ? 1 : 0) + (isBig6(match.away.id) ? 1 : 0);
  }

  function isClash(match) {
    return big6Count(match) === 2;
  }

  function uniqueSorted(list) {
    var seen = {};
    var out = [];
    (list || []).forEach(function (match) {
      if (!match || !match.id || seen[match.id]) return;
      seen[match.id] = true;
      out.push(match);
    });
    out.sort(byKickoff);
    return out;
  }

  function selectMatches(matches, opts) {
    var now = opts.now;
    var comp = opts.comp || "all";
    var team = opts.team || "all";
    var list = (matches || []).filter(function (match) {
      if (!match || !match.kickoff || isNaN(Date.parse(match.kickoff))) return false;
      if (comp !== "all" && match.comp !== comp) return false;
      if (team === "big6") return big6Count(match) > 0;
      if (team !== "all") return involves(match, team);
      return true;
    });
    list.sort(byKickoff);
    if (team !== "all" && team !== "big6") {
      var comps = comp === "all" ? ["pl", "ucl"] : [comp];
      var past = [];
      comps.forEach(function (name) {
        var finished = list.filter(function (match) {
          return match.comp === name && finishedWithScore(match) && Date.parse(match.kickoff) <= now;
        });
        past = past.concat(finished.slice(-5));
      });
      var live = list.filter(function (match) { return match.state === "in"; });
      var upcoming = list.filter(function (match) {
        return match.state !== "post" && match.state !== "in" && !match.voided && Date.parse(match.kickoff) >= now - 60 * 1000;
      });
      var voided = list.filter(function (match) {
        return match.voided && Math.abs(Date.parse(match.kickoff) - now) < 21 * 24 * 60 * 60 * 1000;
      });
      return uniqueSorted(past.concat(live, upcoming.slice(0, 6), voided));
    }
    var start = now - RESULT_WINDOW_MS;
    var end = now + UPCOMING_WINDOW_MS;
    return list.filter(function (match) {
      if (match.state === "in") return true;
      var when = Date.parse(match.kickoff);
      return when >= start && when <= end;
    });
  }

  function dayKey(iso, timeZone) {
    var options = { year: "numeric", month: "2-digit", day: "2-digit" };
    if (timeZone) options.timeZone = timeZone;
    var parts = new Intl.DateTimeFormat("en-CA", options).formatToParts(new Date(iso));
    var year = "";
    var month = "";
    var day = "";
    parts.forEach(function (part) {
      if (part.type === "year") year = part.value;
      if (part.type === "month") month = part.value;
      if (part.type === "day") day = part.value;
    });
    return year + "-" + month + "-" + day;
  }

  function shiftKey(key, days) {
    var parts = String(key).split("-");
    var utc = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]) + days));
    var month = String(utc.getUTCMonth() + 1);
    var day = String(utc.getUTCDate());
    if (month.length < 2) month = "0" + month;
    if (day.length < 2) day = "0" + day;
    return utc.getUTCFullYear() + "-" + month + "-" + day;
  }

  function dayHeading(key, now, timeZone) {
    var today = dayKey(new Date(now).toISOString(), timeZone);
    if (key === today) return "Today";
    if (key === shiftKey(today, 1)) return "Tomorrow";
    if (key === shiftKey(today, -1)) return "Yesterday";
    var parts = String(key).split("-");
    var noon = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), 12));
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "UTC",
      weekday: "short",
      month: "short",
      day: "numeric",
    }).format(noon);
  }

  function groupByDay(matches, timeZone) {
    var groups = [];
    var index = {};
    (matches || []).forEach(function (match) {
      var key = dayKey(match.kickoff, timeZone);
      if (!index[key]) {
        index[key] = { key: key, matches: [] };
        groups.push(index[key]);
      }
      index[key].matches.push(match);
    });
    return groups;
  }

  function formatTime(iso, timeZone, locale) {
    var options = { hour: "numeric", minute: "2-digit" };
    if (timeZone) options.timeZone = timeZone;
    return new Intl.DateTimeFormat(locale || undefined, options).format(new Date(iso));
  }

function yyyymm(date, offset) {
    var index = date.getUTCFullYear() * 12 + date.getUTCMonth() + offset;
    var year = Math.floor(index / 12);
    var month = (index % 12) + 1;
    return String(year) + (month < 10 ? "0" : "") + month;
  }

  function monthsFor(comp, now) {
    var date = now instanceof Date ? now : new Date(now);
    var offsets = comp === "ucl" ? [-2, -1, 0, 1, 2] : [-1, 0, 1, 2];
    return offsets.map(function (offset) { return yyyymm(date, offset); });
  }

  function scoreboardUrl(comp, dates) {
    var url = "https://site.api.espn.com/apis/site/v2/sports/soccer/" + COMPS[comp].espn + "/scoreboard";
    if (dates) url += "?dates=" + encodeURIComponent(dates);
    return url;
  }

  function standingsUrl(comp) {
    return "https://site.api.espn.com/apis/v2/sports/soccer/" + COMPS[comp].espn + "/standings";
  }

  function extractEvents(payload, comp) {
    return ((payload && payload.events) || []).map(function (event) {
      return normalizeEvent(event, comp);
    }).filter(Boolean);
  }

  function statValue(stats, name) {
    var found = null;
    (stats || []).some(function (stat) {
      if (stat && stat.name === name) {
        found = stat;
        return true;
      }
      return false;
    });
    if (!found) return "";
    if (found.displayValue != null && String(found.displayValue) !== "") return String(found.displayValue);
    if (found.value != null) return String(found.value);
    return "";
  }

  function normalizeStanding(entry, comp, group) {
    var team = (entry && entry.team) || {};
    if (team.id == null) return null;
    var note = entry.note || {};
    var rank = Number(statValue(entry.stats, "rank"));
    return {
      comp: comp,
      group: group || "",
      id: String(team.id),
      name: team.shortDisplayName || team.displayName || team.abbreviation || "Team",
      full: team.displayName || team.shortDisplayName || "Team",
      abbr: team.abbreviation || "",
      logo: team.logo || ((team.logos && team.logos[0] && team.logos[0].href) || ""),
      rank: isNaN(rank) ? 0 : rank,
      played: statValue(entry.stats, "gamesPlayed"),
      gd: statValue(entry.stats, "pointDifferential"),
      points: statValue(entry.stats, "points"),
      note: note.description || "",
      noteColor: sanitizeColor(note.color),
    };
  }

  function extractStandings(payload, comp) {
    var children = (payload && payload.children) || [];
    var rows = [];
    children.forEach(function (child) {
      var entries = (child.standings && child.standings.entries) || [];
      var group = children.length > 1 ? (child.name || "") : "";
      entries.forEach(function (entry) {
        var row = normalizeStanding(entry, comp, group);
        if (row) rows.push(row);
      });
    });
    rows.sort(function (a, b) {
      if (a.group !== b.group) return a.group < b.group ? -1 : 1;
      return a.rank - b.rank;
    });
    var year = payload && payload.season && Number(payload.season.year);
    var season = year ? (year + "–" + String(year + 1).slice(-2)) : "";
    return { season: season, rows: rows };
  }

  function applyMonthUpdates(prev, updates) {
    var replaced = {};
    (updates || []).forEach(function (update) {
      if (update && update.key) replaced[update.key] = update.matches || [];
    });
    var map = {};
    (prev || []).forEach(function (match) {
      if (!match || !match.id) return;
      if (replaced[match.comp + ":" + match.sourceMonth]) return;
      map[match.id] = match;
    });
    Object.keys(replaced).forEach(function (key) {
      replaced[key].forEach(function (match) {
        if (match && match.id) map[match.id] = match;
      });
    });
    return Object.keys(map).map(function (id) { return map[id]; });
  }

  function overlayMatches(prev, incoming) {
    var map = {};
    (prev || []).forEach(function (match) {
      if (match && match.id) map[match.id] = match;
    });
    (incoming || []).forEach(function (match) {
      if (match && match.id) map[match.id] = match;
    });
    return Object.keys(map).map(function (id) { return map[id]; });
  }

  function inLiveWindow(match, now) {
    if (!match || match.voided) return false;
    if (match.state === "in") return true;
    if (match.state === "post") return false;
    var when = Date.parse(match.kickoff);
    if (isNaN(when)) return false;
    return now >= when - LIVE_BEFORE_MS && now <= when + LIVE_AFTER_MS;
  }

  function needsLivePoll(matches, now) {
    return (matches || []).some(function (match) { return inLiveWindow(match, now); });
  }

  function livePollTargets(matches, now) {
    var seen = {};
    var out = [];
    (matches || []).forEach(function (match) {
      if (!inLiveWindow(match, now)) return;
      var day = String(match.kickoff || "").slice(0, 10).replace(/-/g, "");
      if (day.length !== 8) return;
      var key = match.comp + ":" + day;
      if (seen[key]) return;
      seen[key] = true;
      out.push({ comp: match.comp, dates: day });
    });
    return out;
  }

  function parsePrefs(raw) {
    var empty = { version: 1, favoriteId: null };
    try {
      var parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
      if (!parsed || typeof parsed !== "object") return empty;
      if (parsed.favoriteId == null || parsed.favoriteId === "") return empty;
      var id = String(parsed.favoriteId);
      if (!/^\d+$/.test(id)) return empty;
      return { version: 1, favoriteId: id };
    } catch (err) {
      return empty;
    }
  }

  function prefsPayload(favoriteId) {
    return {
      version: 1,
      app: "footy-fixtures",
      favoriteId: favoriteId || null,
    };
  }

  function changedScores(prev, next) {
    var byId = {};
    (prev || []).forEach(function (match) {
      if (match && match.id) byId[match.id] = match;
    });
    var changed = [];
    (next || []).forEach(function (match) {
      if (!match || !match.id || !byId[match.id]) return;
      var old = byId[match.id];
      ["home", "away"].forEach(function (which) {
        var before = old[which] ? old[which].score : null;
        var after = match[which] ? match[which].score : null;
        if (after == null || before === after) return;
        if (before == null && after === 0) return;
        changed.push(match.id + ":" + which);
      });
    });
    return changed;
  }

  // "Updated 12s ago", ticking from the last successful fetch.
  function updatedLabel(savedAt, now, flags) {
    flags = flags || {};
    if (!savedAt) {
      if (flags.loading) return "Loading fixtures…";
      if (flags.failed) return "Couldn’t refresh";
      return "Kickoffs in your time";
    }
    var sec = Math.max(0, Math.floor((now - savedAt) / 1000));
    var ago;
    if (sec < 1) ago = "Updated just now";
    else if (sec < 60) ago = "Updated " + sec + "s ago";
    else {
      var min = Math.floor(sec / 60);
      ago = "Updated " + min + " min ago";
    }
    if (flags.failed) return "Couldn’t refresh · " + ago;
    if (flags.refreshing) return "Refreshing…";
    if (flags.live) return "Live · " + ago;
    return ago;
  }

  function ordinal(rank) {
    var n = Number(rank);
    if (!n) return "";
    var mod = n % 100;
    if (mod >= 11 && mod <= 13) return n + "th";
    var last = n % 10;
    if (last === 1) return n + "st";
    if (last === 2) return n + "nd";
    if (last === 3) return n + "rd";
    return n + "th";
  }

  return {
    BIG6: BIG6,
    COMPS: COMPS,
    isBig6: isBig6,
    isClash: isClash,
    big6Count: big6Count,
    normalizeEvent: normalizeEvent,
    finishedWithScore: finishedWithScore,
    resultFor: resultFor,
    formFor: formFor,
    recentResults: recentResults,
    upcomingFor: upcomingFor,
    selectMatches: selectMatches,
    dayKey: dayKey,
    dayHeading: dayHeading,
    groupByDay: groupByDay,
    formatTime: formatTime,
    monthsFor: monthsFor,
    scoreboardUrl: scoreboardUrl,
    standingsUrl: standingsUrl,
    extractEvents: extractEvents,
    extractStandings: extractStandings,
    sanitizeColor: sanitizeColor,
    applyMonthUpdates: applyMonthUpdates,
    overlayMatches: overlayMatches,
    needsLivePoll: needsLivePoll,
    livePollTargets: livePollTargets,
    changedScores: changedScores,
    updatedLabel: updatedLabel,
    parsePrefs: parsePrefs,
    prefsPayload: prefsPayload,
    ordinal: ordinal,
    sourceMonth: sourceMonth,
  };
});
