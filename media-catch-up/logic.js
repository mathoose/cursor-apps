(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.MediaCatchUp = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var KEY = "media-catch-up-v1";
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function emptyState() {
    return { version: 1, showArchived: false, filters: {}, rows: {}, series: {} };
  }

  function youtubeWatch(value) {
    var text = String(value || "").trim();
    if (!text) return "";
    var match = text.match(/(?:[?&]v=|youtu\.be\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{6,})/);
    if (match) return "https://www.youtube.com/watch?v=" + match[1];
    if (/^[A-Za-z0-9_-]{11}$/.test(text)) return "https://www.youtube.com/watch?v=" + text;
    if (/^https?:\/\//i.test(text)) return text;
    return "";
  }

  function normalizeLinks(row) {
    var out = [];
    var seen = {};
    function push(url, label, range) {
      var href = youtubeWatch(url);
      if (!href) return;
      var key = href + "|" + (label || "");
      if (seen[key]) return;
      seen[key] = true;
      var link = { url: href, label: label || "Watch", marksWatching: true };
      if (range && range.length === 2) link.range = range;
      out.push(link);
    }
    if (row && Array.isArray(row.links)) {
      row.links.forEach(function (link) {
        if (!link) return;
        push(link.url || link.youtube || link.id, link.label, Array.isArray(link.range) ? link.range : null);
      });
    }
    if (row && (row.youtube || row.youtubeUrl)) {
      push(row.youtube || row.youtubeUrl, row.youtubeLabel || row.rangeLabel || "Watch", null);
    }
    if (row && (row.patreon || row.patreonUrl)) {
      var patreon = String(row.patreon || row.patreonUrl).trim();
      if (/^https?:\/\//i.test(patreon) && !seen[patreon + "|Patreon"]) {
        seen[patreon + "|Patreon"] = true;
        out.push({ url: patreon, label: "Patreon", marksWatching: false });
      }
    }
    return out;
  }

  function scheduleText(raw) {
    var schedule = raw.postingSchedule || {};
    var bits = [];
    if (schedule.basis) bits.push(schedule.basis);
    if (schedule.mainEpisode) bits.push("Main episode: " + schedule.mainEpisode);
    if (schedule.sundayShow) bits.push("Sunday Show: " + schedule.sundayShow);
    if (schedule.perWeek) bits.push(schedule.perWeek);
    if (schedule.postgames) bits.push(schedule.postgames);
    if (schedule.bonuses) bits.push(schedule.bonuses);
    if (raw.source && raw.source.cutoff && raw.source.cutoff.note) bits.push(raw.source.cutoff.note);
    if (raw.source && raw.source.caveat) bits.push(raw.source.caveat);
    if (!bits.length && raw.scheduleNote) bits.push(String(raw.scheduleNote));
    return bits.join(" ");
  }

  function keepUpFrom(raw) {
    var block = raw.keepUpWithCurrent;
    if (!block || typeof block !== "object") return [];
    return [
      ["latestMainEpisode", "Latest main"],
      ["latestSundayShow", "Latest Sunday"],
      ["latestBonus", "Latest bonus"],
      ["lastPostgame", "Last postgame"],
    ].map(function (pair) {
      var item = block[pair[0]];
      if (!item || item.id == null) return null;
      return {
        role: pair[1],
        id: String(item.id),
        type: item.type || "",
        title: item.title || "",
        date: item.date || "",
        links: normalizeLinks(item),
      };
    }).filter(Boolean);
  }

  function mapRows(raw) {
    var list = Array.isArray(raw.rows) && raw.rows.length ? raw.rows : (Array.isArray(raw.items) ? raw.items : []);
    var ids = {};
    list.forEach(function (item) {
      if (item && item.id != null) ids[String(item.id)] = true;
    });
    return list.map(function (row, index) {
      row = row || {};
      var parent = row.parentId || row.parentEpisodeId || "";
      parent = parent ? String(parent) : "";
      if (parent && !ids[parent]) parent = "";
      var number = row.number;
      if (typeof number !== "number" && typeof row.episodeNumber === "number") number = row.episodeNumber;
      return {
        id: String(row.id || raw.id + "-" + index),
        type: row.type || row.kind || "item",
        number: typeof number === "number" ? number : null,
        title: row.title || "",
        date: row.date || "",
        dateJp: row.dateJp || "",
        detail: row.detail || "",
        part: row.part || null,
        parentId: parent,
        durationMinutes: typeof row.durationMinutes === "number" ? row.durationMinutes : null,
        rangeLabel: row.rangeLabel || "",
        links: normalizeLinks(row),
      };
    });
  }

  function readingGroupsFrom(raw) {
    var block = raw.readingGroups;
    if (!block || !Array.isArray(block.groups)) return null;
    return {
      rule: block.rule || "",
      groups: block.groups.map(function (group) {
        return {
          name: group.name || "",
          note: group.note || "",
          parts: (group.parts || []).map(function (part) {
            return {
              part: part.part,
              id: part.id == null ? "" : String(part.id),
              label: part.label || "",
              title: part.title || "",
              date: part.date || "",
              type: part.alsoCountedAs || "reading",
              links: normalizeLinks(part),
            };
          }),
        };
      }),
    };
  }

  function prepareSeries(raw) {
    raw = raw || {};
    var id = String(raw.id || "series");
    var panels = Array.isArray(raw.panels) ? raw.panels.map(function (panel) {
      return { id: panel.id || "panel", title: panel.title || "", text: panel.text || "" };
    }) : [];
    if (!panels.length && raw.scheduleNote) {
      panels = [{ id: "schedule", title: "Schedule", text: String(raw.scheduleNote) }];
    }
    var rows = mapRows(raw);
    if (!panels.length) {
      var schedule = scheduleText(raw);
      if (schedule) panels = [{ id: "schedule", title: "Schedule", text: schedule }];
    }
    var filterTypes = Array.isArray(raw.filterTypes) ? raw.filterTypes : [];
    if (!filterTypes.length && Array.isArray(raw.items) && raw.items.length) {
      filterTypes = [
        { id: "postgame", label: "Postgames" },
        { id: "sunday", label: "Sunday" },
        { id: "bonus", label: "Bonuses" },
        { id: "reading", label: "Readings" },
      ];
    }
    return {
      id: id,
      title: raw.title || "Series",
      kind: raw.kind || "show",
      placeholder: !!raw.placeholder && !rows.length,
      position: raw.position || null,
      panels: panels,
      filterTypes: filterTypes,
      keepUp: keepUpFrom(raw),
      readingGroups: readingGroupsFrom(raw),
      headerLink: raw.headerLink && raw.headerLink.url ? {
        label: raw.headerLink.label || "Open",
        url: String(raw.headerLink.url),
      } : null,
      rows: rows,
    };
  }

  function shortDate(iso) {
    if (!iso || String(iso).length < 10) return "";
    var parts = String(iso).split("-");
    var month = MONTHS[Number(parts[1]) - 1] || "";
    return month + " " + Number(parts[2]);
  }

  function stamp() {
    return new Date().toISOString();
  }

  function clone(state) {
    return normalizeState(JSON.parse(JSON.stringify(state)));
  }

  function normalizeState(raw) {
    var state = emptyState();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return state;
    state.showArchived = !!raw.showArchived;
    if (raw.filters && typeof raw.filters === "object") {
      Object.keys(raw.filters).forEach(function (seriesId) {
        var bag = raw.filters[seriesId];
        if (!bag || typeof bag !== "object") return;
        var hidden = {};
        Object.keys(bag).forEach(function (type) {
          if (bag[type]) hidden[type] = true;
        });
        state.filters[seriesId] = hidden;
      });
    }
    if (raw.rows && typeof raw.rows === "object") {
      Object.keys(raw.rows).forEach(function (id) {
        var row = raw.rows[id];
        if (!row || typeof row !== "object") return;
        state.rows[id] = {
          status: row.status === "done" || row.status === "watching" ? row.status : "",
          note: typeof row.note === "string" ? row.note : "",
          archived: !!row.archived,
          at: typeof row.at === "string" ? row.at : "",
        };
      });
    }
    if (raw.series && typeof raw.series === "object") {
      Object.keys(raw.series).forEach(function (id) {
        var series = raw.series[id];
        if (!series || typeof series !== "object") return;
        state.series[id] = {
          archived: !!series.archived,
          at: typeof series.at === "string" ? series.at : "",
        };
      });
    }
    return state;
  }

  function exportState(state) {
    var out = normalizeState(state);
    out.version = 1;
    out.app = "media-catch-up";
    return out;
  }

  function entry(state, id) {
    var row = state.rows && state.rows[id];
    if (!row) return { status: "", note: "", archived: false, at: "" };
    return {
      status: row.status === "done" || row.status === "watching" ? row.status : "",
      note: typeof row.note === "string" ? row.note : "",
      archived: !!row.archived,
      at: row.at || "",
    };
  }

  function putRow(state, id, patch) {
    var next = clone(state);
    var cur = entry(next, id);
    next.rows[id] = {
      status: patch.status !== undefined ? patch.status : cur.status,
      note: patch.note !== undefined ? patch.note : cur.note,
      archived: patch.archived !== undefined ? !!patch.archived : cur.archived,
      at: patch.at || stamp(),
    };
    return next;
  }

  function markWatching(state, id) {
    var cur = entry(state, id);
    if (cur.status === "done" || cur.status === "watching") return state;
    return putRow(state, id, { status: "watching" });
  }

  function setDone(state, id, done) {
    return putRow(state, id, { status: done ? "done" : "" });
  }

  function setNote(state, id, note) {
    return putRow(state, id, { note: String(note || "") });
  }

  function setArchived(state, id, archived) {
    return putRow(state, id, { archived: !!archived });
  }

  function setSeriesArchived(state, id, archived) {
    var next = clone(state);
    next.series[id] = { archived: !!archived, at: stamp() };
    return next;
  }

  function setShowArchived(state, show) {
    var next = clone(state);
    next.showArchived = !!show;
    return next;
  }

  function toggleType(state, seriesId, type) {
    var next = clone(state);
    var bag = Object.assign({}, next.filters[seriesId] || {});
    if (bag[type]) delete bag[type];
    else bag[type] = true;
    next.filters[seriesId] = bag;
    return next;
  }

  function typeHidden(state, seriesId, type) {
    return !!(state.filters && state.filters[seriesId] && state.filters[seriesId][type]);
  }

  function isDivider(row) {
    return row.type === "break" && (!row.links || !row.links.length);
  }

  function seriesArchived(state, seriesId) {
    return !!(state.series && state.series[seriesId] && state.series[seriesId].archived);
  }

  function visibleRows(series, state) {
    var show = !!state.showArchived;
    var whole = seriesArchived(state, series.id);
    return (series.rows || []).filter(function (row) {
      if (typeHidden(state, series.id, row.type)) return false;
      var item = entry(state, row.id);
      if ((item.archived || whole) && !show) return false;
      return true;
    });
  }

  function nextUp(series, state) {
    if (seriesArchived(state, series.id)) return null;
    var rows = series.rows || [];
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      if (typeHidden(state, series.id, row.type)) continue;
      if (isDivider(row)) continue;
      var item = entry(state, row.id);
      if (item.archived) continue;
      if (item.status !== "done") return row;
    }
    return null;
  }

  function chapterStats(series, state) {
    var baseline = series.position && typeof series.position.caughtUp === "number" ? series.position.caughtUp : 0;
    var latest = series.position && typeof series.position.latest === "number" ? series.position.latest : baseline;
    var caught = baseline;
    var open = false;
    var behind = 0;
    (series.rows || []).forEach(function (row) {
      if (row.type !== "chapter" || typeof row.number !== "number") return;
      var item = entry(state, row.id);
      if (item.archived) return;
      if (item.status !== "done") behind += 1;
      if (open) return;
      if (item.status === "done") caught = row.number;
      else open = true;
    });
    var label = (series.position && series.position.label) || "Ch";
    return {
      unit: "chapter",
      caughtUp: caught,
      caughtLabel: label + " " + caught,
      latest: latest,
      latestLabel: label + " " + latest,
      behind: behind,
      behindLabel: behind + " behind",
    };
  }

  function itemStats(series, state) {
    var caught = 0;
    var open = false;
    var behind = 0;
    var total = 0;
    var latestRow = null;
    (series.rows || []).forEach(function (row) {
      if (isDivider(row)) return;
      total += 1;
      if (row.date) latestRow = row;
      var item = entry(state, row.id);
      if (item.archived) return;
      if (item.status !== "done") behind += 1;
      if (open) return;
      if (item.status === "done") caught += 1;
      else open = true;
    });
    var latestLabel = series.placeholder ? "Not in yet" : (latestRow ? shortDate(latestRow.date) : total + " items");
    return {
      unit: "item",
      caughtUp: caught,
      caughtLabel: caught + " done",
      latest: total,
      latestLabel: latestLabel,
      behind: behind,
      behindLabel: series.placeholder ? "Waiting on the list" : behind + " behind",
    };
  }

  function stats(series, state) {
    if (series.position && series.position.unit === "chapter") return chapterStats(series, state);
    return itemStats(series, state);
  }

  function timeOf(entryLike) {
    return Date.parse(entryLike && entryLike.at) || 0;
  }

  function pickEntry(current, incoming) {
    if (!current) return incoming;
    if (!incoming) return current;
    var left = timeOf(current);
    var right = timeOf(incoming);
    if (!left && !right) return incoming;
    return right >= left ? incoming : current;
  }

  function mergeState(existing, incoming) {
    existing = normalizeState(existing);
    incoming = normalizeState(incoming);
    var rows = Object.assign({}, existing.rows);
    Object.keys(incoming.rows).forEach(function (id) {
      rows[id] = pickEntry(existing.rows[id], incoming.rows[id]);
    });
    var series = Object.assign({}, existing.series);
    Object.keys(incoming.series).forEach(function (id) {
      series[id] = pickEntry(existing.series[id], incoming.series[id]);
    });
    return normalizeState({
      showArchived: incoming.showArchived,
      filters: Object.keys(incoming.filters).length ? incoming.filters : existing.filters,
      rows: rows,
      series: series,
    });
  }

  return {
    KEY: KEY,
    emptyState: emptyState,
    normalizeState: normalizeState,
    exportState: exportState,
    mergeState: mergeState,
    prepareSeries: prepareSeries,
    youtubeWatch: youtubeWatch,
    shortDate: shortDate,
    entry: entry,
    markWatching: markWatching,
    setDone: setDone,
    setNote: setNote,
    setArchived: setArchived,
    setSeriesArchived: setSeriesArchived,
    setShowArchived: setShowArchived,
    toggleType: toggleType,
    typeHidden: typeHidden,
    isDivider: isDivider,
    seriesArchived: seriesArchived,
    visibleRows: visibleRows,
    nextUp: nextUp,
    stats: stats,
  };
});
