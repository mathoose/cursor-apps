(function () {
  "use strict";

  var L = window.MediaCatchUp;
  var state = L.emptyState();
  var catalog = [];
  var noteRowId = "";

  var main = document.getElementById("main");
  var titleText = document.getElementById("title-text");
  var caption = document.getElementById("caption");
  var allSeries = document.getElementById("all-series");
  var headerLink = document.getElementById("header-link");
  var statsEl = document.getElementById("stats");
  var nextRow = document.getElementById("next-row");
  var nextBtn = document.getElementById("next-up");
  var archivedBtn = document.getElementById("show-archived");
  var noteDialog = document.getElementById("note-dialog");
  var noteText = document.getElementById("note-text");
  var toast = document.getElementById("toast");
  var importFile = document.getElementById("import-file");

  function loadState() {
    try {
      state = L.normalizeState(JSON.parse(localStorage.getItem(L.KEY) || "null"));
    } catch (e) {
      state = L.emptyState();
    }
  }

  function save() {
    localStorage.setItem(L.KEY, JSON.stringify(L.exportState(state)));
  }

  function showToast(message) {
    toast.textContent = message;
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(function () { toast.textContent = ""; }, 2200);
  }

  function currentId() {
    return decodeURIComponent((location.hash || "").replace(/^#\/?/, ""));
  }

  function findSeries(id) {
    for (var i = 0; i < catalog.length; i++) {
      if (catalog[i].id === id) return catalog[i];
    }
    return null;
  }

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function kindLabel(kind) {
    if (kind === "manga") return "Manga";
    if (kind === "anime") return "Anime";
    if (kind === "podcast") return "Podcast";
    if (kind === "show") return "Show";
    return kind ? kind.charAt(0).toUpperCase() + kind.slice(1) : "Series";
  }

  function rowLabel(row) {
    if (row.type === "chapter" && row.number) return String(row.number);
    if (row.type === "extra") return row.part ? "Part " + row.part : "Talk";
    if (row.type === "postgame") return "Post";
    if (row.type === "sunday") return "Sun";
    if (row.type === "bonus") return "Bonus";
    if (row.type === "reading") return "Read";
    if (row.type === "main" && row.number) return String(row.number);
    if (row.type === "main") return "Ep";
    if (row.number) return String(row.number);
    return "";
  }

  function paintChrome(series) {
    var home = !series;
    titleText.textContent = home ? "Media Catch Up" : series.title;
    caption.textContent = home ? "Shows, manga, podcasts" : kindLabel(series.kind);
    allSeries.hidden = home;
    if (!home && series.headerLink && series.headerLink.url) {
      headerLink.hidden = false;
      headerLink.href = series.headerLink.url;
      headerLink.textContent = series.headerLink.label || "Open";
    } else {
      headerLink.hidden = true;
      headerLink.removeAttribute("href");
    }
    archivedBtn.setAttribute("aria-pressed", state.showArchived ? "true" : "false");
    archivedBtn.textContent = state.showArchived ? "Archived on" : "Archived";
    if (!series) {
      statsEl.hidden = true;
      statsEl.innerHTML = "";
      nextRow.hidden = false;
      nextBtn.hidden = true;
      return;
    }
    var info = L.stats(series, state);
    var next = L.nextUp(series, state);
    statsEl.hidden = false;
    statsEl.innerHTML =
      "<p><strong>" + esc(info.caughtLabel) + "</strong><span>Where you are</span></p>" +
      "<p><strong>" + esc(info.latestLabel) + "</strong><span>Latest release</span></p>" +
      "<p><strong>" + esc(String(info.behind)) + "</strong><span>" + esc(info.unit === "chapter" ? "chapters behind" : "items behind") + "</span></p>";
    nextRow.hidden = false;
    nextBtn.hidden = false;
    nextBtn.disabled = !next;
    var nextName = next ? (next.title || rowLabel(next) || "Open") : "";
    if (next && next.type === "chapter" && rowLabel(next)) nextName = rowLabel(next) + " " + (next.title || "");
    nextBtn.textContent = next ? "Next up · " + nextName : "Caught up";
    nextBtn.setAttribute("data-target", next ? next.id : "");
  }

  function toolsHtml(series) {
    var html = '<div class="tools">';
    if (!series) {
      html += '<button type="button" data-act="export">Export JSON</button>';
      html += '<button type="button" data-act="import">Import JSON</button>';
      html += "</div>";
      return html;
    }
    var archived = L.seriesArchived(state, series.id);
    html += '<button type="button" data-act="archive-series" data-id="' + esc(series.id) + '">' +
      (archived ? "Unarchive series" : "Archive series") + "</button>";
    html += '<button type="button" data-act="export">Export JSON</button>';
    html += '<button type="button" data-act="import">Import JSON</button>';
    html += "</div>";
    return html;
  }

  function chipsHtml(series) {
    if (!series.filterTypes.length) return "";
    var html = '<div class="chips" role="group" aria-label="Hide types">';
    series.filterTypes.forEach(function (type) {
      var hidden = L.typeHidden(state, series.id, type.id);
      html += '<button type="button" data-act="filter" data-id="' + esc(series.id) + '" data-type="' + esc(type.id) + '" aria-pressed="' + (hidden ? "false" : "true") + '">' +
        esc(type.label) + "</button>";
    });
    html += "</div>";
    return html;
  }

  function panelsHtml(series) {
    return (series.panels || []).map(function (panel) {
      return '<section class="panel"><p><b>' + esc(panel.title) + ".</b> " + esc(panel.text) + "</p></section>";
    }).join("");
  }

  function linkHtml(row) {
    if (!row.links || !row.links.length) {
      if (row.type === "break") return "";
      var missing = row.type === "chapter" || row.type === "extra" ? "No reaction" : "No link";
      return '<span class="missing">' + missing + "</span>";
    }
    return row.links.map(function (link) {
      var marks = link.marksWatching !== false;
      var act = marks ? ' data-act="watch" data-id="' + esc(row.id) + '"' : "";
      return '<a class="watch' + (marks ? "" : " secondary") + '" href="' + esc(link.url) + '"' + act + ">" + esc(link.label) + "</a>";
    }).join("");
  }

  function keepUpHtml(series) {
    if (!series.keepUp || !series.keepUp.length) return "";
    var html = '<section class="panel"><p><b>Keep up.</b> Latest of each. These are the same rows as the list.</p>';
    series.keepUp.forEach(function (item) {
      html += '<div class="keep-line"><span class="num">' + esc(item.role) + "</span>" +
        '<span class="when">' + esc(L.shortDate(item.date)) + "</span>" +
        '<span class="name">' + esc(item.title) + "</span>" +
        linkHtml(item) + "</div>";
    });
    html += "</section>";
    return html;
  }

  function readingsHtml(series) {
    var block = series.readingGroups;
    if (!block || !block.groups || !block.groups.length) return "";
    var html = '<section class="panel"><p><b>Readings.</b> ' + esc(block.rule) + "</p>";
    block.groups.forEach(function (group) {
      html += '<p class="group-name">' + esc(group.name) + "</p>";
      if (group.note) html += '<p class="group-note">' + esc(group.note) + "</p>";
      (group.parts || []).forEach(function (part) {
        html += '<div class="keep-line is-child"><span class="num">' + esc(part.part) + "</span>" +
          '<span class="when">' + esc(L.shortDate(part.date)) + "</span>" +
          '<span class="name">' + esc(part.title) + "</span>" +
          linkHtml(part) + "</div>";
      });
    });
    html += "</section>";
    return html;
  }

  function rowHtml(row, nextId) {
    var item = L.entry(state, row.id);
    var next = row.id === nextId;
    if (L.isDivider(row)) {
      var cls = "break" + (item.archived ? " is-archived" : "");
      var text = L.shortDate(row.date) + " · " + (row.title || "Break week");
      if (row.detail) text += " · " + row.detail;
      return '<div class="' + cls + '" data-id="' + esc(row.id) + '" id="row-' + esc(row.id) + '">' +
        "<p>" + esc(text) + "</p>" +
        '<button type="button" data-act="note" data-id="' + esc(row.id) + '"' + (item.note ? ' class="has-note"' : "") + ">Note</button>" +
        '<button type="button" data-act="archive" data-id="' + esc(row.id) + '">' + (item.archived ? "Restore" : "Archive") + "</button>" +
        "</div>";
    }
    var cls = "row";
    if (row.parentId) cls += " is-child";
    if (item.status === "watching") cls += " is-watching";
    if (item.status === "done") cls += " is-done";
    if (item.archived) cls += " is-archived";
    if (next) cls += " is-next";
    var bits = [];
    if (next) bits.push('<span class="next-tag">Next</span>');
    var marker = rowLabel(row);
    if (marker) bits.push('<span class="num">' + esc(marker) + "</span>");
    if (row.date) {
      var when = L.shortDate(row.date);
      if (row.durationMinutes) when += " · " + row.durationMinutes + "m";
      bits.push('<span class="when">' + esc(when) + "</span>");
    }
    bits.push('<span class="name">' + esc(row.title || "Untitled") + "</span>");
    if (item.note) bits.push('<span class="note-dot">Note</span>');
    var doneLabel = "Mark done " + (row.title || row.id);
    return '<div class="' + cls + '" data-id="' + esc(row.id) + '" id="row-' + esc(row.id) + '">' +
      '<label class="check"><input type="checkbox" data-act="done" data-id="' + esc(row.id) + '"' +
      (item.status === "done" ? " checked" : "") + ' aria-label="' + esc(doneLabel) + '"></label>' +
      '<div class="body"><p class="line">' + bits.join(" ") + "</p></div>" +
      '<div class="acts">' + linkHtml(row) +
      '<button type="button" data-act="note" data-id="' + esc(row.id) + '"' + (item.note ? ' class="has-note"' : "") + ">Note</button>" +
      '<button type="button" data-act="archive" data-id="' + esc(row.id) + '">' + (item.archived ? "Restore" : "Archive") + "</button>" +
      "</div></div>";
  }

  function homeHtml() {
    var rows = catalog.filter(function (series) {
      return state.showArchived || !L.seriesArchived(state, series.id);
    });
    var html = toolsHtml(null);
    if (!rows.length) {
      html += '<p class="empty">No series to show. Turn Archived on to bring one back.</p>';
      return html;
    }
    html += '<div class="list">';
    rows.forEach(function (series) {
      var info = L.stats(series, state);
      var archived = L.seriesArchived(state, series.id);
      html += '<button type="button" class="row' + (archived ? " is-archived" : "") + '" data-act="open" data-id="' + esc(series.id) + '">' +
        '<span class="body"><span class="line"><span class="num">' + esc(series.title) + "</span> " +
        '<span class="when">' + esc(kindLabel(series.kind)) + "</span></span>" +
        '<span class="line"><span class="when">' + esc(info.caughtLabel) + " · " + esc(info.latestLabel) + " · " + esc(info.behindLabel) + "</span></span></span>" +
        "</button>";
    });
    html += "</div>";
    return html;
  }

  function seriesHtml(series) {
    var next = L.nextUp(series, state);
    var nextId = next ? next.id : "";
    var rows = L.visibleRows(series, state);
    var html = toolsHtml(series) + chipsHtml(series) + panelsHtml(series) + keepUpHtml(series) + readingsHtml(series);
    if (series.placeholder && !series.rows.length) {
      html += '<p class="empty">No episodes in this list yet.</p>';
    }
    if (!rows.length && series.rows.length) {
      html += '<p class="empty">Nothing in this view. Archived rows stay hidden until Archived is on.</p>';
    }
    html += '<div class="list">';
    rows.forEach(function (row) { html += rowHtml(row, nextId); });
    html += "</div>";
    return html;
  }

  function render() {
    var series = findSeries(currentId());
    paintChrome(series);
    main.innerHTML = series ? seriesHtml(series) : homeHtml();
  }

  function paintWatching(id) {
    var node = document.getElementById("row-" + id);
    if (!node) return;
    var item = L.entry(state, id);
    node.classList.toggle("is-watching", item.status === "watching");
    node.classList.toggle("is-done", item.status === "done");
  }

  function openNote(id) {
    var series = findSeries(currentId());
    var row = null;
    if (series) {
      series.rows.forEach(function (item) { if (item.id === id) row = item; });
    }
    noteRowId = id;
    document.getElementById("note-heading").textContent = row && row.title ? row.title : "Note";
    noteText.value = L.entry(state, id).note;
    if (typeof noteDialog.showModal === "function") noteDialog.showModal();
    noteText.focus();
  }

  function onClick(event) {
    var el = event.target.closest("[data-act]");
    if (!el || !main.contains(el) && el.id !== "next-up" && el.id !== "show-archived" && el.id !== "all-series") {
      if (event.target === nextBtn || event.target === archivedBtn || event.target === allSeries) el = event.target;
      else return;
    }
    if (event.target === nextBtn) el = nextBtn;
    if (event.target === archivedBtn) el = archivedBtn;
    if (event.target === allSeries) el = allSeries;
    var act = el.getAttribute("data-act") || el.id;
    var id = el.getAttribute("data-id") || "";
    if (act === "all-series") {
      location.hash = "#/";
      return;
    }
    if (act === "show-archived") {
      state = L.setShowArchived(state, !state.showArchived);
      save();
      render();
      return;
    }
    if (act === "next-up") {
      var target = nextBtn.getAttribute("data-target");
      var node = target && document.getElementById("row-" + target);
      if (node) node.scrollIntoView({ block: "start" });
      return;
    }
    if (act === "open") {
      location.hash = "#/" + encodeURIComponent(id);
      return;
    }
    if (act === "watch") {
      state = L.markWatching(state, id);
      save();
      paintWatching(id);
      return;
    }
    if (act === "done") {
      state = L.setDone(state, id, el.checked);
      save();
      render();
      return;
    }
    if (act === "note") {
      openNote(id);
      return;
    }
    if (act === "archive") {
      var item = L.entry(state, id);
      state = L.setArchived(state, id, !item.archived);
      save();
      render();
      return;
    }
    if (act === "archive-series") {
      state = L.setSeriesArchived(state, id, !L.seriesArchived(state, id));
      save();
      render();
      return;
    }
    if (act === "filter") {
      state = L.toggleType(state, id, el.getAttribute("data-type"));
      save();
      render();
      return;
    }
    if (act === "export") {
      var blob = new Blob([JSON.stringify(L.exportState(state), null, 2)], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "media-catch-up.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      return;
    }
    if (act === "import") {
      importFile.click();
    }
  }

  main.addEventListener("click", onClick);
  nextBtn.addEventListener("click", onClick);
  archivedBtn.addEventListener("click", onClick);
  allSeries.addEventListener("click", onClick);

  function commitNote(saveIt) {
    if (!noteRowId) return;
    if (saveIt) {
      state = L.setNote(state, noteRowId, noteText.value);
      save();
    }
    noteRowId = "";
  }

  noteDialog.querySelector("form").addEventListener("submit", function (event) {
    commitNote(!!(event.submitter && event.submitter.value === "save"));
    render();
  });

  noteDialog.addEventListener("close", function () {
    commitNote(noteDialog.returnValue === "save");
    render();
  });

  importFile.addEventListener("change", function () {
    var file = importFile.files && importFile.files[0];
    importFile.value = "";
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(String(reader.result || ""));
        if (window.AppsBackup && AppsBackup.isUnifiedBackup(parsed)) {
          parsed = AppsBackup.getAppSlice(parsed, "media-catch-up");
          if (!parsed) {
            showToast("No Media Catch Up data in that file");
            return;
          }
        }
        state = L.mergeState(state, L.normalizeState(parsed));
        save();
        render();
        showToast("Imported progress");
      } catch (e) {
        showToast("That file isn’t JSON this app can read");
      }
    };
    reader.readAsText(file);
  });

  window.addEventListener("hashchange", render);

  fetch("data/catalog.json", { cache: "no-cache" })
    .then(function (res) { if (!res.ok) throw new Error("catalog"); return res.json(); })
    .then(function (body) {
      var files = body.files || [];
      return Promise.all(files.map(function (file) {
        return fetch("data/" + file, { cache: "no-cache" }).then(function (res) {
          if (!res.ok) throw new Error(file);
          return res.json();
        });
      }));
    })
    .then(function (seriesList) {
      catalog = seriesList.map(L.prepareSeries);
      loadState();
      if (!location.hash) location.hash = "#/";
      render();
    })
    .catch(function () {
      main.innerHTML = '<p class="empty">Couldn’t load the series list.</p>';
    });
})();
