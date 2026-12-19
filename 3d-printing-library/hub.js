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
  var reviewProjects = [];
  var projectClosed = {};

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
      ? '<img class="shot" src="' + esc(project.image) + '" alt="' + esc(previewAlt(project)) + '" loading="lazy" onerror="this.remove()">'
      : "";
    var fit = project.imageFit === "contain" ? " shot-contain" : "";
    return '<div class="shot-wrap thumb-' + esc(project.thumb || "box") + fit + '">' + img + "</div>";
  }

  var CHEVRON = '<svg class="row-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

  function previewAlt(project) {
    var first = galleryItems(project)[0];
    if (first && (first.alt || first.caption)) return first.alt || first.caption;
    return project.title || "";
  }

  function previewBand(project) {
    var img = project.image
      ? '<img class="shot" src="' + esc(project.image) + '" alt="' + esc(previewAlt(project)) + '" loading="lazy" onerror="this.remove()">'
      : "";
    var fit = project.imageFit === "contain" ? " shot-contain" : "";
    return '<span class="row-preview thumb-' + esc(project.thumb || "box") + fit + '">' + img + "</span>";
  }

  function rowHtml(opts) {
    var open = openRow === opts.key;
    var shot = opts.shot || "";
    var aside = opts.aside || "";
    var head =
      '<button type="button" class="row-head' + (opts.preview ? " has-preview" : "") + '" data-toggle="' + esc(opts.key) + '" aria-expanded="' + (open ? "true" : "false") + '">' +
        (opts.preview || opts.thumb || "") +
        '<span class="row-main">' +
          '<span class="row-title">' + esc(opts.title) + "</span>" +
          '<span class="row-meta">' + opts.meta + "</span>" +
        "</span>" +
        '<span class="row-end">' + (opts.end || "") + CHEVRON + "</span>" +
      "</button>";
    var face = shot
      ? '<div class="row-face">' + shot + '<div class="row-stack">' + head + aside + "</div></div>"
      : head;
    return (
      '<article class="row' + (open ? " is-open" : "") + (shot ? " has-shot" : "") + '"' +
        (opts.id ? ' data-id="' + esc(opts.id) + '"' : "") +
        ' data-row="' + esc(opts.key) + '">' +
        face +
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
      projectExtra(project) +
      '<div class="actions">' +
        (open ? '<a class="chip chip-solid" href="' + esc(open) + '"' + (project.href ? "" : ' target="_blank" rel="noopener"') + ">Open</a>" : "") +
        fileChips(project, 3) +
        (extra > 0 ? '<button type="button" class="chip" data-act="detail">' + extra + (extra === 1 ? " more file" : " more files") + "</button>" : "") +
        linkButtons(project) +
        archiveButton() +
      "</div>"
    );
  }

  var FAV_FLAG = '<span class="flag flag-fav" title="Favorite">★ Favorite</span>';

  function projectRow(project, meta, end, prefix) {
    return rowHtml({
      key: (prefix || "p:") + project.id,
      id: project.id,
      preview: previewBand(project),
      title: project.title,
      meta: meta,
      end: end,
      body: function () { return projectBody(project); }
    });
  }

  function galleryItems(project) {
    if (!project || !Array.isArray(project.gallery)) return [];
    return project.gallery.filter(function (item) { return item && item.src; });
  }

  function galleryHtml(project, opts) {
    var items = galleryItems(project);
    if (!items.length) return "";
    var skip = opts && opts.skipSrc;
    var html = "";
    items.forEach(function (item, i) {
      if (skip && item.src === skip) return;
      var label = item.caption || item.alt || "Picture";
      var size = item.w && item.h ? ' width="' + Number(item.w) + '" height="' + Number(item.h) + '"' : "";
      html +=
        '<figure class="gallery-item">' +
          '<button type="button" class="gallery-open" data-gallery="' + i + '" data-gallery-for="' + esc(project.id) + '" aria-label="View larger: ' + esc(label) + '">' +
            '<img src="' + esc(item.src) + '" alt="' + esc(item.alt || label) + '"' + size + ' loading="' + (html ? "lazy" : "eager") + '">' +
          "</button>" +
          "<figcaption>" + esc(label) + "</figcaption>" +
        "</figure>";
    });
    if (!html) return "";
    return '<div class="gallery">' + html + "</div>";
  }

  function printStatsHtml(project) {
    var print = project && project.print;
    if (!print) return "";
    var setup = [print.printer, print.profile, print.material].filter(Boolean).join(" · ");
    var recipe = [print.walls, print.infill, print.supports].filter(Boolean).join(" · ");
    var heads = Array.isArray(print.toolheads) ? print.toolheads : [];
    var plates = Array.isArray(print.plates) ? print.plates : [];
    var colors = Array.isArray(print.colors) ? print.colors : [];
    var html = '<section class="print-stats">';
    if (setup) html += '<p class="print-setup">' + esc(setup) + "</p>";
    if (recipe) html += '<p class="print-setup">' + esc(recipe) + "</p>";
    if (heads.length) {
      html += '<ul class="swatches">' + heads.map(function (head) {
        var hex = head && head.hex ? head.hex : "";
        var style = hex ? ' style="background:' + esc(hex) + '"' : "";
        var label = [head.id, head.name, hex].filter(Boolean).join(" ");
        return '<li><i class="swatch' + (hex ? "" : " swatch-empty") + '"' + style + ' aria-hidden="true"></i>' + esc(label) + "</li>";
      }).join("") + "</ul>";
    }
    if (plates.length) {
      html += '<ul class="plates">' + plates.map(function (plate) {
        var filaments = Array.isArray(plate.filaments) ? plate.filaments : [];
        var line = [plate.time, plate.total].filter(Boolean).join(" · ");
        var bits = filaments.map(function (f) {
          return [f.name, f.grams].filter(Boolean).join(" ");
        }).filter(Boolean).join(" · ");
        return (
          "<li><strong>" + esc(plate.name || "Plate") + "</strong>" +
          (plate.parts ? "<span>" + esc(plate.parts) + "</span>" : "") +
          (line ? "<span>" + esc(line) + "</span>" : "") +
          (bits ? '<span class="filament">' + esc(bits) + "</span>" : "") +
          "</li>"
        );
      }).join("") + "</ul>";
    }
    var total = [print.totalTime, print.totalWeight].filter(Boolean).join(" · ");
    var colorLine = colors.map(function (c) {
      return [c.name, c.grams].filter(Boolean).join(" ");
    }).filter(Boolean).join(" · ");
    if (total) html += '<p class="print-total">Total ' + esc(total) + "</p>";
    if (colorLine) html += '<p class="filament">' + esc(colorLine) + "</p>";
    if (print.note) html += '<p class="print-note">' + esc(print.note) + "</p>";
    if (print.license) html += '<p class="print-note">' + esc(print.license) + "</p>";
    html += "</section>";
    return html;
  }

  function projectExtra(project, opts) {
    var html = printStatsHtml(project) + galleryHtml(project, opts);
    if (!html) return "";
    return '<div class="project-extra">' + html + "</div>";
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
      var name = f.kind === "stl" ? "STL" : f.kind === "3mf" ? "3MF" : f.kind === "pdf" ? "PDF" : f.kind === "folder" ? "Drive" : "ZIP";
      var attrs = f.kind === "pdf" || f.kind === "folder" ? ' target="_blank" rel="noopener"' : " download";
      return '<a class="chip" href="' + esc(f.href) + '"' + attrs + ">" + esc(f.label) + " · " + name + "</a>";
    }).join("");
  }

  function externalLink(url, label) {
    return '<a class="chip' + (label === "3MF" || label === "STL" ? " chip-solid" : "") + '" href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(label) + "</a>";
  }

  function isFitTest(entry) {
    if (entry.kind === "test") return true;
    if (String(entry.id || "").indexOf("-test") >= 0) return true;
    return /test/i.test(String(entry.title || ""));
  }

  function pieceFile(entry) {
    if (!isFitTest(entry) || !entry.exportUrl) return "";
    return '<a class="fit-file" href="' + esc(entry.exportUrl) + '" target="_blank" rel="noopener">Fit test file</a>';
  }

  function projectTools(project) {
    var html = "";
    var folder = project.projectFolder;
    if (folder && folder.url) {
      html += '<a class="chip" href="' + esc(folder.url) + '" target="_blank" rel="noopener">📁 ' + esc(folder.label || project.name) + " folder</a>";
    }
    var adjusters = project.adjusters;
    if (Array.isArray(adjusters)) {
      adjusters.forEach(function (item) {
        if (item && item.url && item.label) {
          html += '<a class="chip" href="' + esc(item.url) + '" target="_blank" rel="noopener">Adjust: ' + esc(item.label) + "</a>";
        }
      });
    }
    if (!html) return "";
    return '<div class="project-tools">' + html + "</div>";
  }

  function reviewGroups() {
    var byName = {};
    var list = [];
    function ensure(name, seed) {
      if (byName[name]) return byName[name];
      var group = {
        name: name,
        image: (seed && (seed.image || seed.projectImage)) || "",
        projectFolder: (seed && seed.projectFolder) || null,
        adjusters: seed && Array.isArray(seed.adjusters) ? seed.adjusters : [],
        order: seed && Array.isArray(seed.order) ? seed.order.slice() : [],
        pieces: []
      };
      byName[name] = group;
      list.push(group);
      return group;
    }
    reviewProjects.forEach(function (project) {
      if (project && project.name) ensure(project.name, project);
    });
    reviewEntries.forEach(function (entry) {
      var name = entry.project || "Other";
      var group = byName[name];
      if (!group) {
        group = ensure(name, {
          projectFolder: entry.projectFolder,
          adjusters: entry.adjusters
        });
      }
      group.pieces.push(entry);
    });
    list.forEach(function (group) {
      var order = group.order;
      group.pieces.sort(function (a, b) {
        var ia = order.indexOf(a.id);
        var ib = order.indexOf(b.id);
        if (ia < 0) ia = order.length;
        if (ib < 0) ib = order.length;
        return ia - ib;
      });
      if (!group.image) {
        for (var i = 0; i < group.pieces.length; i++) {
          if (group.pieces[i].image) {
            group.image = group.pieces[i].image;
            break;
          }
        }
      }
    });
    return list.filter(function (group) { return group.pieces.length; });
  }

  function reviewShot(entry) {
    if (!entry.image) return "";
    var src = esc(entry.image);
    return '<a class="review-shot" href="' + src + '" target="_blank" rel="noopener">' +
      '<img src="' + src + '" alt="' + esc(entry.title || "") + '" loading="lazy">' +
    "</a>";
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
      shot: reviewShot(entry),
      aside: pieceFile(entry),
      title: entry.title,
      meta:
        '<span class="row-status' + statusClass(status) + '">' + esc(status) + "</span>" +
        "<span>" + esc(entry.fromBot || "A bot") + "</span>" +
        '<time datetime="' + esc(entry.requestedAt || "") + '">' + esc(rel(entry.requestedAt)) + "</time>",
      end: entry.referenceStandard ? '<span class="flag flag-ref">Reference</span>' : "",
      body: function () { return reviewBody(entry, status); }
    });
  }

  function projectCard(group) {
    var openN = 0;
    group.pieces.forEach(function (entry) {
      if (!reviewClosed(reviewStatusOf(entry))) openN++;
    });
    var total = group.pieces.length;
    var collapsed = !!projectClosed[group.name];
    return (
      '<section class="rows project-card' + (collapsed ? " is-collapsed" : "") + '" data-project="' + esc(group.name) + '">' +
        '<div class="project-head">' +
          reviewShot({ image: group.image, title: group.name }) +
          '<button type="button" class="project-toggle" data-project-toggle="' + esc(group.name) + '" aria-expanded="' + (collapsed ? "false" : "true") + '" aria-label="' + esc(group.name) + ", " + openN + " open of " + total + '">' +
            '<span class="row-main">' +
              '<span class="row-title">' + esc(group.name) + "</span>" +
              '<span class="row-meta">' + openN + "/" + total + " open</span>" +
            "</span>" +
            '<span class="row-end">' + CHEVRON + "</span>" +
          "</button>" +
        "</div>" +
        projectTools(group) +
        group.pieces.map(reviewRow).join("") +
      "</section>"
    );
  }

  function reviewHtml() {
    if (!reviewEntries.length) return "";
    var openCount = 0;
    reviewEntries.forEach(function (entry) {
      if (!reviewClosed(reviewStatusOf(entry))) openCount++;
    });
    return (
      '<section class="review" aria-labelledby="reviewHeading">' +
        sectionHead(
          "Review",
          '<span class="flag' + (openCount ? "" : " flag-quiet") + '">' +
            (openCount ? openCount + " open" : "Clear") +
          "</span>",
          "reviewHeading"
        ) +
        reviewGroups().map(projectCard).join("") +
      "</section>"
    );
  }

  function setReview(id, status) {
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
            (p.favorite ? FAV_FLAG : "") +
              (badge ? '<span class="flag">' + esc(badge) + "</span>" : "") +
              (p.preview ? '<span class="flag flag-quiet">Preview</span>' : "")
          );
        }).join(""));
    var favs = list.filter(function (p) { return p.favorite; });
    var favHtml = !favs.length ? "" :
      sectionHead("★ Favorites", '<span class="flag flag-fav">' + favs.length + "</span>", "favoritesHead") +
      rowsHtml(favs.map(function (p) {
        return projectRow(
          p,
          '<span class="row-status">' + esc(statusLabel(p)) + "</span>" +
            '<time datetime="' + esc(p.updated) + '">' + esc(rel(p.updated)) + "</time>",
          FAV_FLAG,
          "fav:"
        );
      }).join(""));
    view.innerHTML =
      favHtml +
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
    if (n) return n + (n === 1 ? " file" : " files");
    if (project.links && project.links.makerworld) return "MakerWorld";
    if (project.designer || project.href) return "Designer";
    return "No files yet";
  }

  function libraryCards(list) {
    if (!list.length) return '<p class="empty">No match.</p>';
    return rowsHtml(list.map(function (p) {
      return projectRow(
        p,
        '<span class="row-status">' + esc(statusLabel(p)) + "</span>" +
          "<span>" + esc(fileCount(p)) + "</span>",
        (p.favorite ? FAV_FLAG : "") + (p.preview ? '<span class="flag flag-quiet">Preview</span>' : "")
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
        (galleryItems(project).length ? "" : previewHtml(project)) +
        '<div class="card-body">' +
          '<div class="meta">' +
            (hidden ? '<span class="flag flag-archived">Archived</span>' : "") +
            '<span class="status">' + esc(hidden ? archiveWhere(project) : statusLabel(project)) + "</span>" +
          "</div>" +
          "<p class=\"blurb\">" + esc(project.blurb) + "</p>" +
          projectExtra(project) +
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
    if (filter === "favorites" && !project.favorite) return false;
    if (!q) return true;
    var extra = [];
    galleryItems(project).forEach(function (item) {
      extra.push(item.caption, item.alt);
    });
    if (project.print) {
      extra.push(project.print.printer, project.print.material, project.print.profile);
      (project.print.plates || []).forEach(function (plate) {
        extra.push(plate.name, plate.parts);
      });
    }
    var blob = [project.title, project.blurb].concat((project.files || []).map(function (f) { return f.label; }), extra).join(" ").toLowerCase();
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
          ["all", "favorites", "designers", "files"].map(function (id) {
            var label = id === "all" ? "All" : id === "favorites" ? "★ Favorites" : id === "designers" ? "Designers" : "Files";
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

  var lightboxEl = null;
  var lbIndex = 0;
  var lbId = "";
  var lbImg = null;
  var lbCap = null;

  function ensureLightbox() {
    if (lightboxEl) return;
    lightboxEl = document.createElement("div");
    lightboxEl.className = "lightbox";
    lightboxEl.hidden = true;
    lightboxEl.setAttribute("role", "dialog");
    lightboxEl.setAttribute("aria-modal", "true");
    lightboxEl.setAttribute("aria-label", "Picture");
    lightboxEl.innerHTML =
      '<div class="lightbox-bar">' +
        '<button type="button" class="chip" data-lb="prev">Previous</button>' +
        '<p class="lightbox-cap"></p>' +
        '<button type="button" class="chip" data-lb="next">Next</button>' +
        '<button type="button" class="chip chip-solid" data-lb="close">Close</button>' +
      "</div>" +
      '<div class="lightbox-stage"><img alt=""></div>';
    document.body.appendChild(lightboxEl);
    lbImg = lightboxEl.querySelector("img");
    lbCap = lightboxEl.querySelector(".lightbox-cap");
    lightboxEl.addEventListener("click", function (event) {
      var btn = event.target.closest("[data-lb]");
      if (!btn) return;
      var act = btn.getAttribute("data-lb");
      if (act === "close") closeLightbox();
      else if (act === "prev") openLightbox(lbId, lbIndex - 1);
      else if (act === "next") openLightbox(lbId, lbIndex + 1);
    });
  }

  function openLightbox(id, index) {
    var project = byId[id];
    var items = galleryItems(project);
    if (!items.length || !isFinite(index)) return;
    ensureLightbox();
    if (index < 0) index = items.length - 1;
    if (index >= items.length) index = 0;
    lbId = id;
    lbIndex = index;
    var item = items[index];
    lbImg.src = item.src;
    lbImg.alt = item.alt || item.caption || "";
    lbImg.width = item.w || 1600;
    lbImg.height = item.h || 1600;
    var label = item.caption || item.alt || "Picture";
    lbCap.textContent = (index + 1) + " of " + items.length + " · " + label;
    lightboxEl.hidden = false;
    document.body.style.overflow = "hidden";
    var stage = lightboxEl.querySelector(".lightbox-stage");
    if (stage) {
      stage.scrollTop = 0;
      stage.scrollLeft = 0;
    }
    var closeBtn = lightboxEl.querySelector("[data-lb='close']");
    if (closeBtn) closeBtn.focus();
  }

  function closeLightbox() {
    if (!lightboxEl || lightboxEl.hidden) return;
    lightboxEl.hidden = true;
    document.body.style.overflow = "";
    if (lbImg) lbImg.removeAttribute("src");
  }

  document.addEventListener("keydown", function (event) {
    if (!lightboxEl || lightboxEl.hidden) return;
    if (event.key === "Escape") closeLightbox();
    else if (event.key === "ArrowRight") openLightbox(lbId, lbIndex + 1);
    else if (event.key === "ArrowLeft") openLightbox(lbId, lbIndex - 1);
  });

  view.addEventListener("click", function (event) {
    var shot = event.target.closest("[data-gallery]");
    if (shot) {
      openLightbox(shot.getAttribute("data-gallery-for"), Number(shot.getAttribute("data-gallery")));
      return;
    }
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
    var projectToggle = event.target.closest("[data-project-toggle]");
    if (projectToggle) {
      var name = projectToggle.getAttribute("data-project-toggle");
      projectClosed[name] = !projectClosed[name];
      if (projectClosed[name] && openRow && openRow.indexOf("review:") === 0) {
        var pieceId = openRow.slice("review:".length);
        reviewEntries.forEach(function (entry) {
          if (entry.id === pieceId && (entry.project || "Other") === name) openRow = null;
        });
      }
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
      reviewProjects = data && Array.isArray(data.projects) ? data.projects : [];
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
