/* v43: Project log (replaces the Files list). Pure logic so it can be
   unit-tested in node: per-project start time, print/time/gram totals,
   latest generated PNG (kept even when out of date) with a comment about
   what changed since that image, and a latest-edits log by model/plate.
   Data in: print_catalog rows + project_plates rows (already loaded by
   ready.js). No invented numbers: unknown estimates are counted as
   unknown, never folded into totals as if they were zero-cost prints. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PrinterProjectLog = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function ts(v) {
    var t = v ? Date.parse(v) : NaN;
    return isNaN(t) ? 0 : t;
  }
  function num(v) { var n = Number(v); return isFinite(n) && n > 0 ? n : 0; }
  function safeUrl(url) { var s = String(url || "").trim(); return /^https:\/\//i.test(s) ? s : ""; }
  /* Same normalisation as plates.js / the plate-status Edge Function. */
  function normFile(s) {
    return String(s == null ? "" : s).split(/[\\/]/).pop().replace(/\.(gcode\.3mf|3mf|gcode)$/i, "")
      .toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  }
  function linkedRow(plate, rows) {
    if (!plate || !plate.file_name) return null;
    var n = normFile(plate.file_name);
    var hits = (rows || []).filter(function (r) { return normFile(r.file_name) === n; });
    return hits[0] || null;
  }
  function rowMinutes(r) { return num(r && (r.est_minutes != null ? r.est_minutes : r.minutes)); }
  function rowGrams(r) { return num(r && (r.filament_g != null ? r.filament_g : r.grams)); }
  function isPrintedRow(r, localStatus) {
    if (!r) return false;
    var ls = localStatus && localStatus[r.id];
    return r.status === "done" || r.status === "printed" ||
      (typeof ls === "string" && ls.indexOf("printed") === 0);
  }

  /* Every generated image we know for a project, newest source first.
     Generated previews (plate thumb / iso / top / preview grid) outrank a
     finished-goods photo: he asked for the latest generated PNG, kept even
     if a newer progress photo has not been taken yet. */
  function photoCandidates(rows, plates) {
    var out = [];
    function add(url, label, at, title, generated) {
      url = safeUrl(url);
      if (!url) return;
      out.push({ url: url, label: label, at: at || 0, title: title || "", generated: !!generated });
    }
    (plates || []).forEach(function (p) {
      add(p.thumb_url, "Plate image", ts(p.updated_at) || ts(p.created_at), p.label, true);
    });
    (rows || []).forEach(function (r) {
      var at = ts(r.updated_at) || ts(r.created_at);
      var title = r.title || r.file_name || "";
      var as = (r.raw && typeof r.raw === "object" && r.raw.assets) || {};
      add(r.preview_iso_url, "Generated plate PNG", at, title, true);
      add(r.preview_top_url, "Generated plate PNG · top", at, title, true);
      add(as.grid_a, "Preview grid PNG", at, title, true);
      add(as.grid_b, "Cross-section PNG", at, title, true);
      add(r.finished_photo_url, "Finished photo", at, title, false);
    });
    var seen = {};
    out = out.filter(function (c) { if (seen[c.url]) return false; seen[c.url] = 1; return true; });
    out.sort(function (a, b) {
      return (b.generated - a.generated) || (b.at - a.at);
    });
    return out;
  }

  function plural(n, word) { return n + " " + word + (n === 1 ? "" : "s"); }

  /* Comment beside the photo: what the log knows happened after the image
     was generated, so an out-of-date PNG is never read as current. */
  function changesSincePhoto(photo, entries) {
    if (!photo) {
      return { printed: 0, added: 0, edited: 0,
        text: "No generated PNG yet — start, totals and log are still tracked here. The latest image will sit here when one is generated." };
    }
    if (!photo.at) {
      return { printed: 0, added: 0, edited: 0,
        text: "Latest available image (its date was not recorded) — it may not show the newest work; the log beside it is current." };
    }
    var printed = 0, added = 0, edited = 0;
    (entries || []).forEach(function (e) {
      if (!e.at || e.at <= photo.at) return;
      if (e.kind === "printed") printed++;
      else if (e.kind === "added") added++;
      else if (e.kind === "edited") edited++;
    });
    var parts = [];
    if (printed) parts.push(plural(printed, "print") + " finished");
    if (added) parts.push(plural(added, "model/plate") + " added");
    if (edited) parts.push(plural(edited, "model") + " edited");
    return { printed: printed, added: added, edited: edited,
      text: parts.length
        ? "Since this image: " + parts.join(" · ") + " — the photo may not show them yet."
        : "No newer prints or edits since this image." };
  }

  /* Log entries for one project, newest first. Printed events come from
     plates (printed_at) and done catalog rows; added from created_at;
     edited from updated_at clearly after created_at. A plate and its
     linked catalog row added at the same moment are one entry, not two. */
  function projectEntries(project, rows, plates, localStatus) {
    var entries = [];
    var linkedIds = {};
    (plates || []).forEach(function (p) {
      var row = linkedRow(p, rows);
      if (row) linkedIds[row.id] = 1;
      var thumb = safeUrl(p.thumb_url) || (row && safeUrl(row.preview_iso_url)) || "";
      var mins = rowMinutes(row) || num(p.est_minutes != null ? p.est_minutes : p.minutes);
      var grams = rowGrams(row) || num(p.filament_g != null ? p.filament_g : p.grams);
      if (ts(p.created_at)) entries.push({ at: ts(p.created_at), project: project,
        title: p.label || (row && (row.title || row.file_name)) || "Plate",
        kind: "added", detail: "Plate added", thumb: thumb, minutes: mins, grams: grams,
        status: p.eff || p.status || "" });
      if ((p.eff || p.status) === "printed" && ts(p.printed_at)) entries.push({ at: ts(p.printed_at),
        project: project, title: p.label || "Plate", kind: "printed",
        detail: "Printed", thumb: thumb, minutes: mins, grams: grams, status: "printed" });
    });
    (rows || []).forEach(function (r) {
      var thumb = safeUrl(r.preview_iso_url) || safeUrl(r.preview_top_url) || "";
      var title = r.title || r.file_name || "Untitled";
      var created = ts(r.created_at), updated = ts(r.updated_at);
      if (created && !linkedIds[r.id]) entries.push({ at: created, project: project,
        title: title, kind: "added", detail: "Model added", thumb: thumb,
        minutes: rowMinutes(r), grams: rowGrams(r), status: r.status || "" });
      if (updated && created && updated > created + 60000) entries.push({ at: updated,
        project: project, title: title, kind: "edited", detail: "Model edited",
        thumb: thumb, minutes: rowMinutes(r), grams: rowGrams(r), status: r.status || "" });
      if (isPrintedRow(r, localStatus) && !linkedIds[r.id] && (updated || created))
        entries.push({ at: updated || created, project: project, title: title,
          kind: "printed", detail: "Printed", thumb: thumb,
          minutes: rowMinutes(r), grams: rowGrams(r), status: "printed" });
    });
    entries.sort(function (a, b) { return b.at - a.at; });
    return entries;
  }

  /* One binder page per project. opts: { localStatus, archivedProjects,
     showDone } — archived projects stay out unless Done is on, exactly as
     the old Files list behaved. */
  function buildProjects(rows, plates, opts) {
    opts = opts || {};
    var localStatus = opts.localStatus || {};
    var groups = {}, order = [];
    function group(name) {
      name = name || "Ungrouped";
      if (!groups[name]) { groups[name] = { project: name, rows: [], plates: [] }; order.push(name); }
      return groups[name];
    }
    (rows || []).forEach(function (r) { group(r.project).rows.push(r); });
    (plates || []).forEach(function (p) { group(p.project).plates.push(p); });

    var projects = order.filter(function (name) {
      return opts.showDone || !(opts.archivedProjects && opts.archivedProjects[name]);
    }).map(function (name) {
      var g = groups[name];
      /* Items = plates (with their linked catalog estimates) + loose rows.
         A linked row is never counted twice. */
      var linkedIds = {}, items = [];
      g.plates.forEach(function (p) {
        var row = linkedRow(p, g.rows);
        if (row) linkedIds[row.id] = 1;
        items.push({ printed: (p.eff || p.status) === "printed",
          printing: (p.eff || p.status) === "printing",
          minutes: rowMinutes(row) || num(p.est_minutes != null ? p.est_minutes : p.minutes),
          grams: rowGrams(row) || num(p.filament_g != null ? p.filament_g : p.grams) });
      });
      g.rows.forEach(function (r) {
        if (linkedIds[r.id]) return;
        items.push({ printed: isPrintedRow(r, localStatus),
          printing: r.status === "printing",
          minutes: rowMinutes(r), grams: rowGrams(r) });
      });
      var totals = { items: items.length, printed: 0, printing: 0, remaining: 0,
        minutes: 0, grams: 0, printedMinutes: 0, printedGrams: 0,
        remainingMinutes: 0, remainingGrams: 0, unknownEstimates: 0 };
      items.forEach(function (it) {
        totals.minutes += it.minutes; totals.grams += it.grams;
        if (!it.minutes && !it.grams) totals.unknownEstimates++;
        if (it.printed) {
          totals.printed++; totals.printedMinutes += it.minutes; totals.printedGrams += it.grams;
        } else {
          if (it.printing) totals.printing++;
          totals.remainingMinutes += it.minutes; totals.remainingGrams += it.grams;
        }
      });
      totals.remaining = totals.items - totals.printed;
      totals.pct = totals.items ? Math.round(totals.printed * 100 / totals.items) : 0;

      var starts = [], edits = [], firstPrinted = 0;
      g.rows.forEach(function (r) {
        if (ts(r.created_at)) starts.push(ts(r.created_at));
        if (ts(r.updated_at) || ts(r.created_at)) edits.push(ts(r.updated_at) || ts(r.created_at));
      });
      g.plates.forEach(function (p) {
        if (ts(p.created_at)) starts.push(ts(p.created_at));
        if (ts(p.updated_at) || ts(p.created_at)) edits.push(ts(p.updated_at) || ts(p.created_at));
        if (ts(p.printed_at)) {
          edits.push(ts(p.printed_at));
          if (!firstPrinted || ts(p.printed_at) < firstPrinted) firstPrinted = ts(p.printed_at);
        }
      });
      var entries = projectEntries(name, g.rows, g.plates, localStatus);
      if (entries.length) edits.push(entries[0].at);
      var photo = photoCandidates(g.rows, g.plates)[0] || null;
      return {
        project: name, rows: g.rows, plates: g.plates, totals: totals,
        startedAt: starts.length ? Math.min.apply(null, starts) : (firstPrinted || 0),
        firstPrintedAt: firstPrinted,
        latestEditAt: edits.length ? Math.max.apply(null, edits) : 0,
        photo: photo, changes: changesSincePhoto(photo, entries),
        entries: entries
      };
    });
    projects.sort(function (a, b) {
      return (b.latestEditAt - a.latestEditAt) || String(a.project).localeCompare(String(b.project));
    });
    return projects;
  }

  /* Latest edits across every project, newest first (binder front tab). */
  function latestEdits(projects, limit) {
    var all = [];
    (projects || []).forEach(function (p) {
      (p.entries || []).forEach(function (e) { all.push(e); });
    });
    all.sort(function (a, b) { return b.at - a.at; });
    return limit ? all.slice(0, limit) : all;
  }

  return { buildProjects: buildProjects, latestEdits: latestEdits,
    photoCandidates: photoCandidates, changesSincePhoto: changesSincePhoto,
    projectEntries: projectEntries, linkedRow: linkedRow, ts: ts };
});
