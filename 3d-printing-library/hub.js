(function () {
  var KEY = "3d-printing-library-v1";
  var HUB = window.PRINT_HUB;
  var projects = (HUB && HUB.projects ? HUB.projects : []).slice().sort(function (a, b) {
    var delta = Date.parse(b.updated) - Date.parse(a.updated);
    if (delta) return delta;
    return String(a.title).localeCompare(String(b.title));
  });
  var byId = {};
  projects.forEach(function (p) { byId[p.id] = p; });

  var state = load();
  var seenAt = state.lastVisit;
  var tab = "feed";
  var query = "";
  var filter = "all";
  var openId = null;
  var openMode = null;
  // One row is open at a time, so the rest of the list stays on screen.
  var openRow = null;
  var foldOpen = false;
  var draft = {};
  var detailId = null;
  var backTab = "feed";
  var undoSnap = null;
  var undoTimer = null;

  var appEl = document.getElementById("app");
  var view = document.getElementById("view");
  var titleEl = document.getElementById("pageTitle");
  var ledeEl = document.getElementById("pageLede");
  var badgeEl = document.getElementById("navBadge");

  state.lastVisit = new Date().toISOString();
  save();

  function fresh() {
    return { version: 1, app: "3d-printing-library", lastVisit: null, prints: {}, archived: {}, restored: {}, review: {} };
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return fresh();
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return fresh();
      if (!parsed.prints || typeof parsed.prints !== "object") parsed.prints = {};
      if (!parsed.archived || typeof parsed.archived !== "object") parsed.archived = {};
      if (!parsed.restored || typeof parsed.restored !== "object") parsed.restored = {};
      if (!parsed.review || typeof parsed.review !== "object") parsed.review = {};
      parsed.version = 1;
      parsed.app = "3d-printing-library";
      return parsed;
    } catch (e) {
      return fresh();
    }
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) { /* private mode */ }
  }

  function markOf(id) {
    return state.prints[id] || null;
  }

  function repoArchived(project) {
    return !!(project && (project.archived === true || project.archivedAt));
  }

  function stamp(id, key) {
    var bag = state[key] || {};
    var entry = bag[id];
    return entry && entry.at ? Date.parse(entry.at) : 0;
  }

  function phoneArchived(id) {
    return stamp(id, "archived") > stamp(id, "restored");
  }

  function phoneRestored(id) {
    return stamp(id, "restored") > stamp(id, "archived");
  }

  function isHidden(project) {
    if (!project) return false;
    if (phoneArchived(project.id)) return true;
    if (repoArchived(project) && !phoneRestored(project.id)) return true;
    return false;
  }

  function active() {
    return projects.filter(function (p) { return !isHidden(p); });
  }

  function archivedList() {
    return projects.filter(isHidden);
  }

  var REVIEW_STATUSES = ["not tested yet", "in progress", "ready to test", "tested ok", "needs changes"];
  var reviewEntries = [];

  function reviewSaved(id) {
    return state.review && state.review[id];
  }

  function reviewStatusOf(entry) {
    var saved = reviewSaved(entry.id);
    if (saved && saved.status) return saved.status;
    return entry.status || "not tested yet";
  }

  function reviewClosed(status) {
    return status === "tested ok" || status === "done";
  }

  function reviewForProject(id) {
    for (var i = 0; i < reviewEntries.length; i++) {
      if (reviewEntries[i].id === id) return reviewEntries[i];
    }
    return null;
  }

  function isPending(project) {
    if (reviewForProject(project.id)) return false;
    if (!project.testPrint || !project.testPrint.requested) return false;
    var mark = markOf(project.id);
    if (!mark) return true;
    if (mark.status === "printed" || mark.status === "skipped") return false;
    if (mark.status === "snoozed") return Date.parse(mark.snoozeUntil) <= Date.now();
    return true;
  }

  function pending() {
    return active().filter(isPending);
  }

  function snoozedCount() {
    return active().filter(function (p) {
      var mark = markOf(p.id);
      return mark && mark.status === "snoozed" && Date.parse(mark.snoozeUntil) > Date.now();
    }).length;
  }

  function rel(iso) {
    var t = Date.parse(iso);
    if (!isFinite(t)) return "";
    var sec = Math.round((Date.now() - t) / 1000);
    if (sec < 45) return "just now";
    var min = Math.floor(sec / 60);
    if (min < 60) return min + "m ago";
    var hr = Math.floor(sec / 3600);
    if (hr < 36) return hr + "h ago";
    var day = Math.floor(hr / 24);
    if (day < 14) return day + "d ago";
    var week = Math.round(day / 7);
    if (week < 8) return week + "w ago";
    return new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }

  function asked(iso) {
    var t = Date.parse(iso);
    if (!isFinite(t)) return "Asked";
    var hours = Math.floor((Date.now() - t) / 3600000);
    if (hours < 1) return "Asked just now";
    if (hours < 24) return "Asked " + hours + (hours === 1 ? " hour" : " hours") + " ago";
    var days = Math.floor(hours / 24);
    if (days === 1) return "Asked yesterday";
    return "Asked " + days + " days ago";
  }

  function visitBadge(project) {
    var updated = Date.parse(project.updated);
    var added = Date.parse(project.added);
    var since = seenAt ? Date.parse(seenAt) : Date.now() - 72 * 3600000;
    if (!(updated > since)) return "";
    if (!isFinite(added) || Math.abs(updated - added) < 2 * 3600000) return "New";
    return "Updated";
  }

  function statusLabel(project) {
    var mark = markOf(project.id);
    if (mark && mark.status === "printed") return "Printed";
    if (mark && mark.status === "skipped") return "Skipped";
    if (isPending(project)) return "Test print waiting";
    if (project.preview) return "Preview";
    return "Ready";
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function previewHtml(project) {
    var img = project.image
      ? '<img class="shot" src="' + esc(project.image) + '" alt="" loading="lazy" onerror="this.remove()">'
      : "";
    return '<div class="shot-wrap thumb-' + esc(project.thumb || "box") + '">' + img + "</div>";
  }

  var CHEVRON = '<svg class="row-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

  function previewBand(project) {
    var img = project.image
      ? '<img class="shot" src="' + esc(project.image) + '" alt="" loading="lazy" onerror="this.remove()">'
      : "";
    return '<span class="row-preview thumb-' + esc(project.thumb || "box") + '">' + img + "</span>";
  }

  function rowHtml(opts) {
    var open = openRow === opts.key;
    return (
      '<article class="row' + (open ? " is-open" : "") + '"' +
        (opts.id ? ' data-id="' + esc(opts.id) + '"' : "") +
        ' data-row="' + esc(opts.key) + '">' +
        '<button type="button" class="row-head' + (opts.preview ? " has-preview" : "") + '" data-toggle="' + esc(opts.key) + '" aria-expanded="' + (open ? "true" : "false") + '">' +
          (opts.preview || opts.thumb || "") +
          '<span class="row-main">' +
            '<span class="row-title">' + esc(opts.title) + "</span>" +
            '<span class="row-meta">' + opts.meta + "</span>" +
          "</span>" +
          '<span class="row-end">' + (opts.end || "") + CHEVRON + "</span>" +
        "</button>" +
        (open ? '<div class="row-body">' + opts.body() + "</div>" : "") +
      "</article>"
    );
  }

  function rowsHtml(html) {
    return '<div class="rows">' + html + "</div>";
  }

  function sectionHead(title, flag, id) {
    return (
      '<div class="section-head">' +
        "<h2" + (id ? ' id="' + id + '"' : "") + ">" + esc(title) + "</h2>" +
        (flag || "") +
      "</div>"
    );
  }

  function projectBody(project) {
    var open = project.href || project.designer;
    var extra = (project.files || []).length - 3;
    return (
      '<p class="blurb">' + esc(project.blurb) + "</p>" +
      '<div class="actions">' +
        (open ? '<a class="chip chip-solid" href="' + esc(open) + '"' + (project.href ? "" : ' target="_blank" rel="noopener"') + ">Open</a>" : "") +
        fileChips(project, 3) +
        (extra > 0 ? '<button type="button" class="chip" data-act="detail">' + extra + (extra === 1 ? " more file" : " more files") + "</button>" : "") +
        linkButtons(project) +
        archiveButton() +
      "</div>"
    );
  }

  function projectRow(project, meta, end) {
    return rowHtml({
      key: "p:" + project.id,
      id: project.id,
      preview: previewBand(project),
      title: project.title,
      meta: meta,
      end: end,
      body: function () { return projectBody(project); }
    });
  }

  function linkButtons(project) {
    var html = "";
    var links = project.links || {};
    if (links.makerworld) {
      html += '<a class="chip" href="' + esc(links.makerworld) + '" target="_blank" rel="noopener">MakerWorld</a>';
    }
    if (links.bambuHandy) {
      html += '<a class="chip" href="' + esc(links.bambuHandy) + '" target="_blank" rel="noopener">Bambu Handy</a>';
    }
    return html;
  }

  function archiveButton() {
    return '<button type="button" class="chip" data-act="archive">Archive</button>';
  }

  function fileChips(project, limit) {
    var files = project.files || [];
    var shown = limit ? files.slice(0, limit) : files;
    return shown.map(function (f) {
      var name = f.kind === "stl" ? "STL" : f.kind === "3mf" ? "3MF" : "ZIP";
      return '<a class="chip" href="' + esc(f.href) + '" download>' + esc(f.label) + " · " + name + "</a>";
    }).join("");
  }

  function comingChip(label) {
    return '<span class="chip chip-wait">' + esc(label) + "</span>";
  }

  function externalLink(url, label) {
    return '<a class="chip' + (label === "3MF" || label === "STL" ? " chip-solid" : "") + '" href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(label) + "</a>";
  }

  function exportKind(url) {
    if (/\.3mf/i.test(url)) return "3MF";
    if (/\.stl/i.test(url)) return "STL";
    return "Export";
  }

  function reviewFiles(entry) {
    var listed = entry.files || [];
    var files = [];
    listed.forEach(function (file) {
      if (!file || !file.url || !file.label) return;
      files.push({
        label: file.label,
        url: file.url,
        p1p3mf: file.p1p3mf || "",
        u1gcode: file.u1gcode || "",
        stl: file.stl || ""
      });
    });
    if (files.length) return files;
    if (entry.exportUrl) files.push({ label: exportKind(entry.exportUrl), url: entry.exportUrl });
    if (entry.instructionsUrl) files.push({ label: "Instructions", url: entry.instructionsUrl });
    return files;
  }

  function reviewFileFormats(file) {
    var formats = [];
    if (file.p1p3mf) formats.push({ label: "P1P 3MF", url: file.p1p3mf });
    if (file.u1gcode) formats.push({ label: "U1 gcode", url: file.u1gcode });
    if (file.stl) formats.push({ label: "STL", url: file.stl });
    return formats;
  }

  function reviewFileHtml(file) {
    var main = '<a href="' + esc(file.url) + '" target="_blank" rel="noopener">' + esc(file.label) + "</a>";
    var formats = reviewFileFormats(file);
    if (!formats.length) return main;
    var subs = formats.map(function (fmt) {
      return '<a href="' + esc(fmt.url) + '" target="_blank" rel="noopener">' + esc(fmt.label) + "</a>";
    }).join('<span class="file-dot" aria-hidden="true">·</span>');
    return '<span class="file-item">' + main + '<span class="file-subs">' + subs + "</span></span>";
  }

  function reviewToolLinks(entry) {
    var links = [];
    var folder = entry.projectFolder;
    if (folder && folder.url && folder.label) {
      links.push({ label: "📁 " + folder.label + " folder", url: folder.url });
    }
    var adjusters = entry.adjusters;
    if (Array.isArray(adjusters)) {
      adjusters.forEach(function (item) {
        if (item && item.url && item.label) {
          links.push({ label: "Adjust: " + item.label, url: item.url });
        }
      });
    }
    return links;
  }

  function reviewToolHtml(tools) {
    return tools.map(function (file) {
      return '<a class="chip" href="' + esc(file.url) + '" target="_blank" rel="noopener">' + esc(file.label) + "</a>";
    }).join("");
  }

  function reviewFileLinks(entry) {
    var files = reviewFiles(entry);
    var tools = reviewToolLinks(entry);
    var formats = files.some(function (file) { return reviewFileFormats(file).length; });
    var klass = "file-links" +
      (tools.length ? " has-tools" : "") +
      (formats ? " has-formats" : "");
    if (!files.length) {
      return comingChip("Files coming") + (tools.length
        ? '<p class="' + klass + '">' + reviewToolHtml(tools) + "</p>"
        : "");
    }
    return '<p class="' + klass + '">' +
      files.map(reviewFileHtml).join("") +
      reviewToolHtml(tools) +
    "</p>";
  }

  function statusClass(status) {
    if (status === "ready to test") return "";
    if (status === "needs changes") return " st-fix";
    if (status === "in progress") return " st-busy";
    return " st-quiet";
  }

  function reviewBody(entry, status) {
    var options = REVIEW_STATUSES.slice();
    if (options.indexOf(status) < 0) options.push(status);
    var request = (entry.latestRequest || "").trim();
    // A short latestRequest is the last change. A long one is the print
    // essay, which lives in the instructions file instead of on this row.
    var change = request && request.length <= 160
      ? '<p class="change">' + esc(request) + "</p>"
      : "";
    var result = reviewClosed(status) || status === "needs changes"
      ? ""
      : '<p class="result">Not printed yet.</p>';
    return (
      reviewFileLinks(entry) +
      change +
      result +
      '<label class="status-pick"><span>Status</span>' +
        '<select class="review-status" data-review="' + esc(entry.id) + '" aria-label="Status for ' + esc(entry.title) + '">' +
          options.map(function (name) {
            return '<option value="' + esc(name) + '"' + (name === status ? " selected" : "") + ">" + esc(name) + "</option>";
          }).join("") +
        "</select>" +
      "</label>"
    );
  }

  function reviewRow(entry) {
    var status = reviewStatusOf(entry);
    var key = "review:" + entry.id;
    return rowHtml({
      key: key,
      title: entry.title,
      meta:
        '<span class="row-status' + statusClass(status) + '">' + esc(status) + "</span>" +
        "<span>" + esc(entry.fromBot || "A bot") + "</span>" +
        '<time datetime="' + esc(entry.requestedAt || "") + '">' + esc(rel(entry.requestedAt)) + "</time>",
      end: entry.referenceStandard ? '<span class="flag flag-ref">Reference</span>' : "",
      body: function () { return reviewBody(entry, status); }
    });
  }

  function reviewHtml() {
    if (!reviewEntries.length) return "";
    var open = [];
    var closed = [];
    reviewEntries.slice().sort(function (a, b) {
      return Date.parse(b.requestedAt) - Date.parse(a.requestedAt);
    }).forEach(function (entry) {
      if (reviewClosed(reviewStatusOf(entry))) closed.push(entry);
      else open.push(entry);
    });
    return (
      '<section class="review" aria-labelledby="reviewHeading">' +
        sectionHead(
          "Review",
          '<span class="flag' + (open.length ? "" : " flag-quiet") + '">' +
            (open.length ? open.length + " open" : "Clear") +
          "</span>",
          "reviewHeading"
        ) +
        (open.length
          ? rowsHtml(open.map(reviewRow).join(""))
          : '<p class="empty">Nothing is waiting. Tested requests are folded below.</p>') +
        (closed.length
          ? '<details class="tested-fold"' + (foldOpen ? " open" : "") + "><summary>" + closed.length + " tested</summary>" +
              rowsHtml(closed.map(reviewRow).join("")) +
            "</details>"
          : "") +
      "</section>"
    );
  }

  function setReview(id, status) {
    var wasClosed = false;
    reviewEntries.forEach(function (entry) {
      if (entry.id === id) wasClosed = reviewClosed(reviewStatusOf(entry));
    });
    // The row moves between the open list and the tested fold, so close it.
    if (wasClosed !== reviewClosed(status) && openRow === "review:" + id) openRow = null;
    state.review[id] = { status: status, at: new Date().toISOString() };
    if (byId[id] && reviewClosed(status)) {
      state.prints[id] = {
        status: "printed",
        at: state.review[id].at,
        note: "Marked in Review",
        rating: null
      };
    } else if (byId[id]) {
      var mark = state.prints[id];
      if (mark && mark.note === "Marked in Review") delete state.prints[id];
    }
    save();
    render();
  }

  function renderFeed() {
    titleEl.textContent = "Latest";
    var list = active();
    var newest = list[0];
    var parked = archivedList().length;
    ledeEl.textContent = newest
      ? newest.title + " · " + rel(newest.updated)
      : (parked ? "Everything is archived." : "Nothing in the library yet.");
    var feed = !list.length
      ? '<p class="empty">' + (parked
        ? "The feed is clear. Archived projects are off this list."
        : "The library is empty.") + "</p>"
      : rowsHtml(list.map(function (p) {
          var badge = visitBadge(p);
          return projectRow(
            p,
            '<span class="row-status">' + esc(statusLabel(p)) + "</span>" +
              '<time datetime="' + esc(p.updated) + '">' + esc(rel(p.updated)) + "</time>",
            (badge ? '<span class="flag">' + esc(badge) + "</span>" : "") +
              (p.preview ? '<span class="flag flag-quiet">Preview</span>' : "")
          );
        }).join(""));
    view.innerHTML =
      reviewHtml() +
      sectionHead("Projects", list.length ? '<span class="flag flag-quiet">' + list.length + "</span>" : "") +
      feed;
  }

  function renderReminders() {
    var list = pending();
    var snoozed = snoozedCount();
    titleEl.textContent = "Reminders";
    ledeEl.textContent = list.length
      ? list.length + (list.length === 1 ? " test print still open." : " test prints still open.")
      : "Nothing is waiting.";
    if (!list.length) {
      view.innerHTML =
        '<p class="empty">You’re clear. A new model shows up here when it asks for a test print and you haven’t marked it.</p>' +
        (snoozed ? '<p class="quiet">' + snoozed + (snoozed === 1 ? " print is" : " prints are") + " snoozed.</p>" : "");
      return;
    }
    view.innerHTML = rowsHtml(list.map(function (p) {
      var who = p.testPrint.by === "agent" ? "an agent" : p.testPrint.by || "someone";
      return rowHtml({
        key: "p:" + p.id,
        id: p.id,
        preview: previewBand(p),
        title: p.title,
        meta:
          '<span class="row-status">' + esc(asked(p.testPrint.requested)) + "</span>" +
          "<span>by " + esc(who) + "</span>",
        body: function () { return reminderBody(p); }
      });
    }).join("")) + (snoozed ? '<p class="quiet">' + snoozed + " snoozed.</p>" : "");
  }

  function reminderBody(p) {
    var expanded = openId === p.id ? openMode : "";
    var d = draft[p.id] || { rating: 0, note: "" };
    return (
      '<div class="actions">' +
        '<button type="button" class="chip chip-solid" data-act="printed">Printed it</button>' +
        '<button type="button" class="chip" data-act="skip">Skip</button>' +
        '<button type="button" class="chip" data-act="snooze">Snooze</button>' +
        archiveButton() +
        '<button type="button" class="chip" data-act="detail">Details</button>' +
      "</div>" +
      (expanded === "printed"
        ? '<form class="sheet" data-form="printed">' +
            '<p class="sheet-label">How did it print?</p>' +
            '<div class="stars" role="radiogroup" aria-label="Rating">' +
              [1, 2, 3, 4, 5].map(function (n) {
                return '<button type="button" class="star' + (d.rating >= n ? " on" : "") + '" data-star="' + n + '" aria-label="' + n + '">' + n + "</button>";
              }).join("") +
            "</div>" +
            '<label class="note-label">Note <input type="text" name="note" maxlength="160" placeholder="Optional" value="' + esc(d.note) + '"></label>' +
            '<button type="submit" class="chip chip-solid">Save</button>' +
          "</form>"
        : "") +
      (expanded === "snooze"
        ? '<div class="sheet">' +
            '<p class="sheet-label">Remind me</p>' +
            '<div class="actions">' +
              '<button type="button" class="chip" data-snooze="1">Tomorrow</button>' +
              '<button type="button" class="chip" data-snooze="3">In 3 days</button>' +
              '<button type="button" class="chip" data-snooze="7">Next week</button>' +
            "</div>" +
          "</div>"
        : "")
    );
  }

  function fileCount(project) {
    var n = (project.files || []).length;
    if (!n) return project.designer || project.href ? "Designer" : "No files yet";
    return n + (n === 1 ? " file" : " files");
  }

  function libraryCards(list) {
    if (!list.length) return '<p class="empty">No match.</p>';
    return rowsHtml(list.map(function (p) {
      return projectRow(
        p,
        '<span class="row-status">' + esc(statusLabel(p)) + "</span>" +
          "<span>" + esc(fileCount(p)) + "</span>",
        p.preview ? '<span class="flag flag-quiet">Preview</span>' : ""
      );
    }).join(""));
  }

  function archiveWhere(project) {
    if (phoneArchived(project.id)) return "On this phone";
    if (repoArchived(project)) return "Hidden for everyone";
    return "Archived";
  }

  function renderArchived() {
    var list = archivedList();
    titleEl.textContent = "Archived";
    ledeEl.textContent = list.length
      ? list.length + (list.length === 1 ? " archived project." : " archived projects.")
      : "Nothing is archived.";
    view.innerHTML =
      '<button type="button" class="back-btn" data-go="library">Library</button>' +
      (list.length ? rowsHtml(list.map(function (p) {
        return (
          '<article class="row" data-id="' + esc(p.id) + '">' +
            '<div class="row-head has-preview">' +
              previewBand(p) +
              '<button type="button" class="row-link" data-act="detail">' +
                '<span class="row-main">' +
                  '<span class="row-title">' + esc(p.title) + "</span>" +
                  '<span class="row-meta"><span>' + esc(archiveWhere(p)) + "</span></span>" +
                "</span>" +
              "</button>" +
              '<button type="button" class="chip chip-solid" data-act="restore">Restore</button>' +
            "</div>" +
          "</article>"
        );
      }).join("")) : '<p class="empty">The archive is clear. Archive a project from the feed and it will show up here.</p>');
  }

  function renderDetail() {
    var project = byId[detailId];
    titleEl.textContent = project ? project.title : "Project";
    ledeEl.textContent = project ? rel(project.updated) : "";
    if (!project) {
      view.innerHTML = '<p class="empty">That project is not in the library.</p>';
      return;
    }
    var hidden = isHidden(project);
    var open = project.href || project.designer;
    view.innerHTML =
      '<button type="button" class="back-btn" data-back="1">Back</button>' +
      '<article class="card" data-id="' + esc(project.id) + '">' +
        previewHtml(project) +
        '<div class="card-body">' +
          '<div class="meta">' +
            (hidden ? '<span class="flag flag-archived">Archived</span>' : "") +
            '<span class="status">' + esc(hidden ? archiveWhere(project) : statusLabel(project)) + "</span>" +
          "</div>" +
          "<p class=\"blurb\">" + esc(project.blurb) + "</p>" +
          '<div class="actions">' +
            (hidden
              ? '<button type="button" class="chip chip-solid" data-act="restore">Restore</button>'
              : '<button type="button" class="chip chip-solid" data-act="archive">Archive</button>') +
            (open ? '<a class="chip" href="' + esc(open) + '"' + (project.href ? "" : ' target="_blank" rel="noopener"') + ">Open</a>" : "") +
            fileChips(project) +
            linkButtons(project) +
          "</div>" +
        "</div>" +
      "</article>";
  }

  function matches(project) {
    var q = query.trim().toLowerCase();
    if (filter === "designers" && !(project.designer || project.href)) return false;
    if (filter === "files" && !(project.files && project.files.length)) return false;
    if (!q) return true;
    var blob = [project.title, project.blurb].concat((project.files || []).map(function (f) { return f.label; })).join(" ").toLowerCase();
    return blob.indexOf(q) >= 0;
  }

  function renderLibrary() {
    var parked = archivedList().length;
    titleEl.textContent = "Library";
    ledeEl.textContent = parked
      ? parked + " archived."
      : "Designers and downloads.";
    var list = active().filter(matches);
    view.innerHTML =
      '<button type="button" class="archive-row" data-go="archived"><span>Archived</span><strong>' + parked + "</strong></button>" +
      '<div class="tools">' +
        '<input id="q" type="search" placeholder="Search models" value="' + esc(query) + '" autocomplete="off">' +
        '<div class="filters" role="tablist">' +
          ["all", "designers", "files"].map(function (id) {
            var label = id === "all" ? "All" : id === "designers" ? "Designers" : "Files";
            return '<button type="button" class="chip' + (filter === id ? " chip-solid" : "") + '" data-filter="' + id + '">' + label + "</button>";
          }).join("") +
        "</div>" +
      "</div>" +
      '<div id="libraryList">' + (list.length ? libraryCards(list) : '<p class="empty">' + (query || filter !== "all" ? "No match." : "The library is clear.") + "</p>") + "</div>" +
      '<p class="quiet links">' +
        '<a href="' + esc(HUB.etsy) + '" target="_blank" rel="noopener">Etsy shop</a>' +
        ' · <a href="' + esc(HUB.privateHref) + '" target="_blank" rel="noopener">Private models</a>' +
        ' · <a href="' + esc(HUB.github) + '" target="_blank" rel="noopener">Library on GitHub</a>' +
      "</p>";
  }

  function paintBadge() {
    var n = pending().length;
    document.querySelectorAll("[data-tab]").forEach(function (btn) {
      var on = btn.getAttribute("data-tab") === tab;
      btn.classList.toggle("active", on);
      if (on) btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    });
    if (!badgeEl) return;
    if (n > 0) {
      badgeEl.hidden = false;
      badgeEl.textContent = n > 9 ? "9+" : String(n);
    } else {
      badgeEl.hidden = true;
      badgeEl.textContent = "";
    }
  }

  function hashFor() {
    if (tab === "detail" && detailId) return "detail/" + detailId;
    return tab;
  }

  function render() {
    paintBadge();
    paintArchiveLink();
    if (tab === "reminders") renderReminders();
    else if (tab === "library") renderLibrary();
    else if (tab === "archived") renderArchived();
    else if (tab === "detail") renderDetail();
    else renderFeed();
    var next = "#" + hashFor();
    if (location.hash !== next) history.replaceState(null, "", next);
  }

  function paintArchiveLink() {
    var link = document.getElementById("archiveLink");
    if (!link) return;
    var n = archivedList().length;
    link.textContent = n ? "Archived " + n : "Archived";
    link.classList.toggle("has-count", n > 0);
    link.setAttribute("aria-current", tab === "archived" ? "page" : "false");
  }

  function closeRows() {
    openRow = null;
    openId = null;
    openMode = null;
  }

  function rowEl(key) {
    var nodes = view.querySelectorAll("[data-row]");
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].getAttribute("data-row") === key) return nodes[i];
    }
    return null;
  }

  // Opening a row closes the one above it, which can push the new row off
  // screen or leave its body under the bottom bar.
  function keepRowInView(key) {
    var el = rowEl(key);
    if (!el) return;
    var rect = el.getBoundingClientRect();
    var top = parseFloat(window.getComputedStyle(appEl).paddingTop) || 12;
    var chrome = parseFloat(document.documentElement.style.getPropertyValue("--apps-export-offset")) || 0;
    var bottom = window.innerHeight - chrome - 8;
    var delta = 0;
    if (rect.top < top) delta = rect.top - top;
    else if (rect.bottom > bottom) delta = Math.min(rect.top - top, rect.bottom - bottom);
    if (delta) window.scrollBy(0, delta);
  }

  function toggleRow(key) {
    var next = openRow === key ? null : key;
    closeRows();
    openRow = next;
    render();
    if (next) keepRowInView(next);
  }

  function setTab(next, keepRow) {
    var row = keepRow ? openRow : null;
    tab = next;
    closeRows();
    openRow = row;
    if (next !== "detail") detailId = null;
    render();
    window.scrollTo(0, 0);
    if (row) keepRowInView(row);
  }

  function openDetail(id) {
    if (tab !== "detail") backTab = tab;
    detailId = id;
    tab = "detail";
    openId = null;
    openMode = null;
    render();
    window.scrollTo(0, 0);
  }

  function showToast(text) {
    var toast = document.getElementById("toast");
    var label = document.getElementById("toastText");
    if (!toast || !label) return;
    label.textContent = text;
    toast.hidden = false;
    if (undoTimer) clearTimeout(undoTimer);
    undoTimer = setTimeout(function () {
      toast.hidden = true;
      undoSnap = null;
    }, 7000);
  }

  function hideToast() {
    var toast = document.getElementById("toast");
    if (toast) toast.hidden = true;
    if (undoTimer) clearTimeout(undoTimer);
    undoTimer = null;
  }

  function remember(id) {
    undoSnap = {
      id: id,
      tab: tab,
      detailId: detailId,
      backTab: backTab,
      archived: state.archived[id] ? { at: state.archived[id].at } : null,
      restored: state.restored[id] ? { at: state.restored[id].at } : null
    };
  }

  function archiveProject(id) {
    var project = byId[id];
    if (!project) return;
    remember(id);
    state.archived[id] = { at: new Date().toISOString() };
    delete state.restored[id];
    save();
    tab = "archived";
    detailId = null;
    closeRows();
    showToast(project.title + " archived");
    render();
    window.scrollTo(0, 0);
  }

  function restoreProject(id) {
    var project = byId[id];
    if (!project) return;
    remember(id);
    delete state.archived[id];
    if (repoArchived(project)) state.restored[id] = { at: new Date().toISOString() };
    else delete state.restored[id];
    save();
    showToast(project.title + " restored");
    if (tab === "detail") openDetail(id);
    else render();
  }

  function undoLast() {
    var snap = undoSnap;
    if (!snap) return;
    if (snap.archived) state.archived[snap.id] = { at: snap.archived.at };
    else delete state.archived[snap.id];
    if (snap.restored) state.restored[snap.id] = { at: snap.restored.at };
    else delete state.restored[snap.id];
    save();
    tab = snap.tab;
    detailId = snap.detailId;
    backTab = snap.backTab;
    undoSnap = null;
    hideToast();
    render();
    window.scrollTo(0, 0);
  }

  function setMark(id, mark) {
    state.prints[id] = mark;
    if (mark && mark.status === "printed" && reviewForProject(id)) {
      state.review[id] = { status: "tested ok", at: mark.at || new Date().toISOString() };
    }
    save();
    closeRows();
    render();
  }

  view.addEventListener("click", function (event) {
    var go = event.target.closest("[data-go]");
    if (go) {
      setTab(go.getAttribute("data-go"));
      return;
    }
    var back = event.target.closest("[data-back]");
    if (back) {
      setTab(backTab || "feed", true);
      return;
    }
    var filterBtn = event.target.closest("[data-filter]");
    if (filterBtn) {
      filter = filterBtn.getAttribute("data-filter");
      closeRows();
      render();
      return;
    }
    var toggle = event.target.closest("[data-toggle]");
    if (toggle) {
      toggleRow(toggle.getAttribute("data-toggle"));
      return;
    }
    var card = event.target.closest("[data-id]");
    if (!card) return;
    var id = card.getAttribute("data-id");
    var star = event.target.closest("[data-star]");
    if (star) {
      draft[id] = draft[id] || { rating: 0, note: "" };
      draft[id].rating = Number(star.getAttribute("data-star"));
      var note = card.querySelector('input[name="note"]');
      if (note) draft[id].note = note.value;
      render();
      return;
    }
    var act = event.target.closest("[data-act]");
    if (act) {
      var kind = act.getAttribute("data-act");
      if (kind === "archive") {
        archiveProject(id);
        return;
      }
      if (kind === "restore") {
        restoreProject(id);
        return;
      }
      if (kind === "detail") {
        openDetail(id);
        return;
      }
      if (kind === "skip") {
        setMark(id, { status: "skipped", at: new Date().toISOString() });
        return;
      }
      if (openId === id && openMode === kind) {
        openId = null;
        openMode = null;
      } else {
        openId = id;
        openMode = kind;
        draft[id] = draft[id] || { rating: 0, note: "" };
      }
      render();
      if (openRow) keepRowInView(openRow);
      return;
    }
    var snooze = event.target.closest("[data-snooze]");
    if (snooze) {
      var days = Number(snooze.getAttribute("data-snooze"));
      var until = new Date(Date.now() + days * 86400000).toISOString();
      setMark(id, { status: "snoozed", at: new Date().toISOString(), snoozeUntil: until });
    }
  });

  view.addEventListener("submit", function (event) {
    var form = event.target.closest('[data-form="printed"]');
    if (!form) return;
    event.preventDefault();
    var card = form.closest("[data-id]");
    var id = card.getAttribute("data-id");
    var d = draft[id] || { rating: 0, note: "" };
    var note = form.querySelector('input[name="note"]');
    setMark(id, {
      status: "printed",
      at: new Date().toISOString(),
      rating: d.rating || null,
      note: note ? note.value.trim() : ""
    });
  });

  view.addEventListener("change", function (event) {
    var sel = event.target.closest(".review-status");
    if (!sel) return;
    setReview(sel.getAttribute("data-review"), sel.value);
  });

  // toggle does not bubble, so listen on the way down.
  view.addEventListener("toggle", function (event) {
    var fold = event.target;
    if (fold && fold.classList && fold.classList.contains("tested-fold")) foldOpen = fold.open;
  }, true);

  view.addEventListener("input", function (event) {
    if (event.target.id !== "q") return;
    query = event.target.value;
    closeRows();
    var list = document.getElementById("libraryList");
    if (list) list.innerHTML = libraryCards(active().filter(matches));
  });

  document.getElementById("archiveLink").addEventListener("click", function () {
    setTab("archived");
  });
  document.getElementById("toastUndo").addEventListener("click", undoLast);

  document.querySelectorAll("[data-tab]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      setTab(btn.getAttribute("data-tab"));
    });
  });

  var hash = (location.hash || "").replace("#", "");
  if (hash === "reminders" || hash === "library" || hash === "feed" || hash === "archived") tab = hash;
  else if (hash.indexOf("detail/") === 0 && byId[hash.slice(7)]) {
    detailId = hash.slice(7);
    tab = "detail";
  }
  render();

  fetch("review.json")
    .then(function (res) { return res.json(); })
    .then(function (data) {
      reviewEntries = data && Array.isArray(data.entries) ? data.entries : [];
      if (tab === "feed") render();
    })
    .catch(function () { /* review stays empty */ });

  window.PrintHubState = {
    key: KEY,
    pendingCount: function () { return pending().length; },
    archivedCount: function () { return archivedList().length; },
    isHidden: function (id) { return isHidden(byId[id]); },
    projects: projects
  };
})();
