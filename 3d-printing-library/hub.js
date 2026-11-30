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
  var draft = {};

  var view = document.getElementById("view");
  var titleEl = document.getElementById("pageTitle");
  var ledeEl = document.getElementById("pageLede");
  var badgeEl = document.getElementById("navBadge");

  state.lastVisit = new Date().toISOString();
  save();

  function fresh() {
    return { version: 1, app: "3d-printing-library", lastVisit: null, prints: {} };
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return fresh();
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return fresh();
      if (!parsed.prints || typeof parsed.prints !== "object") parsed.prints = {};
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

  function isPending(project) {
    if (!project.testPrint || !project.testPrint.requested) return false;
    var mark = markOf(project.id);
    if (!mark) return true;
    if (mark.status === "printed" || mark.status === "skipped") return false;
    if (mark.status === "snoozed") return Date.parse(mark.snoozeUntil) <= Date.now();
    return true;
  }

  function pending() {
    return projects.filter(isPending);
  }

  function snoozedCount() {
    return projects.filter(function (p) {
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

  function primaryFile(project) {
    return (project.files || []).filter(function (f) { return f.kind === "stl" || f.kind === "3mf"; })[0] || null;
  }

  function filesOf(project, kind) {
    return (project.files || []).filter(function (f) { return f.kind === kind; });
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

  function fileChips(project, limit) {
    var files = project.files || [];
    var shown = limit ? files.slice(0, limit) : files;
    return shown.map(function (f) {
      var name = f.kind === "stl" ? "STL" : f.kind === "3mf" ? "3MF" : "ZIP";
      return '<a class="chip" href="' + esc(f.href) + '" download>' + esc(f.label) + " · " + name + "</a>";
    }).join("");
  }

  function renderFeed() {
    titleEl.textContent = "Latest";
    var newest = projects[0];
    ledeEl.textContent = newest
      ? newest.title + " · " + rel(newest.updated)
      : "Nothing in the library yet.";
    if (!projects.length) {
      view.innerHTML = '<p class="empty">The library is empty.</p>';
      return;
    }
    view.innerHTML = projects.map(function (p) {
      var badge = visitBadge(p);
      var file = primaryFile(p);
      var open = p.href || p.designer;
      return (
        '<article class="card" data-id="' + esc(p.id) + '">' +
          previewHtml(p) +
          '<div class="card-body">' +
            '<div class="meta">' +
              '<time datetime="' + esc(p.updated) + '">' + esc(rel(p.updated)) + "</time>" +
              (badge ? '<span class="flag">' + esc(badge) + "</span>" : "") +
              (p.preview ? '<span class="flag flag-quiet">Preview</span>' : "") +
            "</div>" +
            "<h2>" + esc(p.title) + "</h2>" +
            '<p class="status">' + esc(statusLabel(p)) + "</p>" +
            "<p class=\"blurb\">" + esc(p.blurb) + "</p>" +
            '<div class="actions">' +
              (file ? '<a class="chip chip-solid" href="' + esc(file.href) + '" download>' + esc(file.kind === "3mf" ? "3MF" : "STL") + "</a>" : "") +
              (filesOf(p, "3mf").length && file && file.kind !== "3mf"
                ? '<a class="chip" href="' + esc(filesOf(p, "3mf")[0].href) + '" download>3MF</a>'
                : "") +
              (open ? '<a class="chip" href="' + esc(open) + '"' + (p.href ? "" : ' target="_blank" rel="noopener"') + ">Open</a>" : "") +
              linkButtons(p) +
            "</div>" +
          "</div>" +
        "</article>"
      );
    }).join("");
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
    view.innerHTML = list.map(function (p) {
      var who = p.testPrint.by === "agent" ? "an agent" : p.testPrint.by || "someone";
      var expanded = openId === p.id ? openMode : "";
      var d = draft[p.id] || { rating: 0, note: "" };
      return (
        '<article class="card remind" data-id="' + esc(p.id) + '">' +
          '<div class="remind-top">' +
            previewHtml(p) +
            '<div class="card-body">' +
              "<h2>" + esc(p.title) + "</h2>" +
              '<p class="status">' + esc(asked(p.testPrint.requested)) + "</p>" +
              '<p class="blurb">Asked by ' + esc(who) + ".</p>" +
            "</div>" +
          "</div>" +
          '<div class="actions pad">' +
            '<button type="button" class="chip chip-solid" data-act="printed">Printed it</button>' +
            '<button type="button" class="chip" data-act="skip">Skip</button>' +
            '<button type="button" class="chip" data-act="snooze">Snooze</button>' +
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
            : "") +
        "</article>"
      );
    }).join("") + (snoozed ? '<p class="quiet">' + snoozed + " snoozed.</p>" : "");
  }

  function libraryCards(list) {
    if (!list.length) return '<p class="empty">No match.</p>';
    return list.map(function (p) {
      var open = p.href || p.designer;
      return (
        '<article class="card" data-id="' + esc(p.id) + '">' +
          '<div class="card-body">' +
            '<div class="meta"><span class="status">' + esc(statusLabel(p)) + "</span>" +
              (p.preview ? '<span class="flag flag-quiet">Preview</span>' : "") +
            "</div>" +
            "<h2>" + esc(p.title) + "</h2>" +
            "<p class=\"blurb\">" + esc(p.blurb) + "</p>" +
            '<div class="actions">' +
              (open ? '<a class="chip chip-solid" href="' + esc(open) + '"' + (p.href ? "" : ' target="_blank" rel="noopener"') + ">Open</a>" : "") +
              fileChips(p) +
              linkButtons(p) +
            "</div>" +
          "</div>" +
        "</article>"
      );
    }).join("");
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
    titleEl.textContent = "Library";
    ledeEl.textContent = "Designers and downloads.";
    var list = projects.filter(matches);
    view.innerHTML =
      '<div class="tools">' +
        '<input id="q" type="search" placeholder="Search models" value="' + esc(query) + '" autocomplete="off">' +
        '<div class="filters" role="tablist">' +
          ["all", "designers", "files"].map(function (id) {
            var label = id === "all" ? "All" : id === "designers" ? "Designers" : "Files";
            return '<button type="button" class="chip' + (filter === id ? " chip-solid" : "") + '" data-filter="' + id + '">' + label + "</button>";
          }).join("") +
        "</div>" +
      "</div>" +
      '<div id="libraryList">' + libraryCards(list) + "</div>" +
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

  function render() {
    paintBadge();
    if (tab === "reminders") renderReminders();
    else if (tab === "library") renderLibrary();
    else renderFeed();
    if (location.hash !== "#" + tab) {
      history.replaceState(null, "", "#" + tab);
    }
  }

  function setTab(next) {
    tab = next;
    openId = null;
    render();
    window.scrollTo(0, 0);
  }

  function setMark(id, mark) {
    state.prints[id] = mark;
    save();
    openId = null;
    openMode = null;
    render();
  }

  view.addEventListener("click", function (event) {
    var filterBtn = event.target.closest("[data-filter]");
    if (filterBtn) {
      filter = filterBtn.getAttribute("data-filter");
      render();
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

  view.addEventListener("input", function (event) {
    if (event.target.id !== "q") return;
    query = event.target.value;
    var list = document.getElementById("libraryList");
    if (list) list.innerHTML = libraryCards(projects.filter(matches));
  });

  document.querySelectorAll("[data-tab]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      setTab(btn.getAttribute("data-tab"));
    });
  });

  var hash = (location.hash || "").replace("#", "");
  if (hash === "reminders" || hash === "library" || hash === "feed") tab = hash;
  render();

  window.PrintHubState = {
    key: KEY,
    pendingCount: function () { return pending().length; },
    projects: projects
  };
})();
