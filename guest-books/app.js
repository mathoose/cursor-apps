(function () {
  "use strict";

  var KEY = "guest-books-v1";
  var SHELVES = [
    { id: "all", label: "All" },
    { id: "majority-report", label: "Majority Report" },
    { id: "democracy-now", label: "Democracy Now" },
    { id: "other", label: "Other" },
    { id: "recommended", label: "Recommended" },
    { id: "saved", label: "Saved" },
    { id: "listening", label: "🎧 Listening" },
  ];
  var OTHER = { graeber: true, gramsci: true, parenti: true };
  var OTHER_ORDER = ["graeber", "gramsci", "parenti"];
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  var AVAIL_KEY = "guest-books-avail-v1";
  var AVAIL_TTL = 6 * 60 * 60 * 1000;
  var catalog = null;
  var avail = loadAvail();
  var availChecking = false;
  var availFailed = false;
  var state = loadState();
  var shelf = "all";
  var openId = "";
  var sheetId = "";

  var main = document.getElementById("main");
  var chips = document.getElementById("chips");
  var search = document.getElementById("q");
  var tagline = document.getElementById("tagline");
  var viewToggle = document.getElementById("view-toggle");
  var sheetRoot = document.getElementById("sheet-root");

  chips.innerHTML = SHELVES.map(function (item) {
    var on = item.id === shelf;
    return '<button type="button" class="chip" role="tab" data-shelf="' + item.id + '" aria-selected="' + on + '">' + item.label + "</button>";
  }).join("");

  chips.addEventListener("click", function (event) {
    var btn = event.target.closest("[data-shelf]");
    if (!btn) return;
    shelf = btn.getAttribute("data-shelf");
    openId = "";
    Array.prototype.forEach.call(chips.querySelectorAll(".chip"), function (chip) {
      chip.setAttribute("aria-selected", chip === btn ? "true" : "false");
    });
    render();
  });

  search.addEventListener("input", render);

  syncViewToggle();
  viewToggle.addEventListener("click", function (event) {
    var btn = event.target.closest("[data-view]");
    if (!btn) return;
    state.layout = btn.getAttribute("data-view");
    state.compact = state.layout !== "full";
    openId = "";
    persist();
    syncViewToggle();
    render();
    window.scrollTo(0, 0);
  });

  main.addEventListener("click", function (event) {
    if (event.target.closest(".row-actions a")) return;
    var colBtn = event.target.closest("[data-collapse]");
    if (colBtn) {
      var cid = colBtn.getAttribute("data-collapse");
      if (state.collapsed[cid]) delete state.collapsed[cid]; else state.collapsed[cid] = true;
      persist(); render(); return;
    }
    var listenBtn = event.target.closest("[data-listening]");
    if (listenBtn) { toggleListening(listenBtn.getAttribute("data-listening")); return; }
    var sheetBtn = event.target.closest("[data-sheet]");
    if (sheetBtn) { openSheet(sheetBtn.getAttribute("data-sheet")); return; }
    var opener = event.target.closest("[data-save]") ? null : event.target.closest("[data-open]");
    if (opener) {
      var id = opener.getAttribute("data-open");
      openId = openId === id ? "" : id;
      render();
      revealOpen();
      return;
    }
    var save = event.target.closest("[data-save]");
    if (save) {
      var id = save.getAttribute("data-save");
      if (state.saved[id]) delete state.saved[id];
      else state.saved[id] = true;
      persist();
      render();
      if (sheetId) paintSheet();
      return;
    }
    if (event.target.closest("#refresh-avail")) { checkAvailability(true); return; }
    var apply = event.target.closest("#apply-library");
    if (apply) {
      var input = document.getElementById("library-code");
      var code = String(input && input.value || "").trim().toLowerCase();
      if (!/^[a-z0-9-]{2,40}$/.test(code)) {
        input.setCustomValidity("Use the short code from your Libby library link, like freelibrary.");
        input.reportValidity();
        return;
      }
      input.setCustomValidity("");
      state.library = code === catalog.libraryDefault ? "" : code;
      persist();
      avail = { library: "", checkedAt: 0, byId: {} };
      availFailed = false;
      render();
      checkAvailability(true);
    }
  });

  sheetRoot.addEventListener("click", function (event) {
    if (event.target.closest(".sheet-backdrop") || event.target.closest("[data-close-sheet]")) { closeSheet(); return; }
    var listenBtn = event.target.closest("[data-listening]");
    if (listenBtn) { toggleListening(listenBtn.getAttribute("data-listening")); return; }
    var save = event.target.closest("[data-save]");
    if (save) {
      var id = save.getAttribute("data-save");
      if (state.saved[id]) delete state.saved[id]; else state.saved[id] = true;
      persist(); render(); paintSheet();
    }
  });
  sheetRoot.addEventListener("input", function (event) {
    var slider = event.target.closest("[data-progress]");
    if (!slider) return;
    var id = slider.getAttribute("data-progress");
    state.progress[id] = Math.max(0, Math.min(100, Number(slider.value) || 0));
    if (!state.listening[id]) state.listening[id] = true;
    persist();
    var out = sheetRoot.querySelector("[data-progress-out]");
    if (out) out.textContent = state.progress[id] + "%";
  });
  main.addEventListener("input", function (event) {
    var slider = event.target.closest("[data-progress]");
    if (!slider) return;
    var id = slider.getAttribute("data-progress");
    state.progress[id] = Math.max(0, Math.min(100, Number(slider.value) || 0));
    if (!state.listening[id]) state.listening[id] = true;
    persist();
    var out = slider.parentNode && slider.parentNode.querySelector("[data-progress-out]");
    if (out) out.textContent = state.progress[id] + "%";
  });
  function toggleListening(id) {
    if (state.listening[id]) delete state.listening[id]; else state.listening[id] = true;
    persist(); render(); if (sheetId) paintSheet();
  }
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && sheetId) closeSheet();
  });

  fetch("books.json")
    .then(function (res) {
      if (!res.ok) throw new Error("catalog");
      return res.json();
    })
    .then(function (data) {
      catalog = data;
      render();
      checkAvailability(false);
    })
    .catch(function () {
      main.innerHTML = '<p class="empty">The shelf didn’t load. Pull to refresh, or hard-refresh Safari.</p>';
    });

  function loadState() {
    try {
      var parsed = JSON.parse(localStorage.getItem(KEY) || "");
      if (!parsed || typeof parsed !== "object") throw new Error("empty");
      return {
        version: 1,
        saved: parsed.saved && typeof parsed.saved === "object" ? parsed.saved : {},
        library: typeof parsed.library === "string" ? parsed.library : "",
        compact: parsed.compact !== false,
        listening: parsed.listening && typeof parsed.listening === "object" ? parsed.listening : {},
        progress: parsed.progress && typeof parsed.progress === "object" ? parsed.progress : {},
        collapsed: parsed.collapsed && typeof parsed.collapsed === "object" ? parsed.collapsed : {},
        layout: ["list","grid","full"].indexOf(parsed.layout) !== -1 ? parsed.layout : (parsed.compact === false ? "full" : "list"),
      };
    } catch (e) {
      return { version: 1, saved: {}, library: "", compact: true, layout: "list", listening: {}, progress: {}, collapsed: {} };
    }
  }

  function persist() {
    var saved = {};
    Object.keys(state.saved).forEach(function (id) {
      if (state.saved[id]) saved[id] = true;
    });
    state.saved = saved;
    localStorage.setItem(KEY, JSON.stringify({
      version: 1,
      saved: saved,
      library: state.library || "",
      compact: state.compact !== false,
      layout: state.layout || "list",
      listening: state.listening || {},
      progress: state.progress || {},
      collapsed: state.collapsed || {},
    }));
  }

  function syncViewToggle() {
    document.body.classList.toggle("is-many", state.layout !== "full");
    document.body.classList.toggle("is-grid", state.layout === "grid");
    Array.prototype.forEach.call(viewToggle.querySelectorAll("button"), function (btn) {
      var on = btn.getAttribute("data-view") === (state.layout || "list");
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function revealOpen() {
    var opened = main.querySelector(".book-collapsed.is-open .book-summary");
    if (!opened) return;
    var header = document.querySelector(".top");
    var headerBottom = header ? header.getBoundingClientRect().bottom : 0;
    var top = opened.getBoundingClientRect().top;
    if (top > headerBottom + 80) {
      window.scrollBy(0, top - headerBottom - 8);
    }
  }

  function libraryCode() {
    var code = (state.library || (catalog && catalog.libraryDefault) || "freelibrary").trim().toLowerCase();
    return /^[a-z0-9-]{2,40}$/.test(code) ? code : "freelibrary";
  }

  function onThisShelf(book) {
    if (shelf === "saved") return !!state.saved[book.id];
    if (shelf === "listening") return !!state.listening[book.id];
    if (shelf === "all") return true;
    if (shelf === "other") return book.shelves.some(function (id) { return OTHER[id]; });
    return book.shelves.indexOf(shelf) !== -1;
  }

  function render() {
    if (!catalog) return;
    var q = search.value.trim().toLowerCase();
    var books = catalog.books.filter(function (book) {
      if (!onThisShelf(book)) return false;
      if (!q) return true;
      var hay = [book.title, book.subtitle, book.author, book.about, book.because || ""].join(" ").toLowerCase();
      return hay.indexOf(q) !== -1;
    });

    var savedCount = Object.keys(state.saved).filter(function (id) { return state.saved[id]; }).length;
    tagline.textContent = savedCount
      ? savedCount + " saved · Libby & Hoopla"
      : "From the shows, onto your library card";

    var html = availBar();
    var intro = !q && state.layout === "full" && catalog.intros && catalog.intros[shelf];
    if (intro) html += '<p class="blurb">' + esc(intro) + "</p>";
    if (!books.length) {
      html += '<p class="empty">' + (q ? "Nothing matches that search." : shelf === "listening" ? "Nothing marked listening yet — open a book and tap 🎧 Listening." : "Nothing on this shelf yet.") + "</p>";
    } else if (q) {
      html += cards(books.slice().sort(byTitle));
    } else if (shelf === "all") {
      html += listeningSection();
      html += showSection("majority-report", "Majority Report");
      html += showSection("democracy-now", "Democracy Now");
      html += otherSection(true);
      html += recommendedSection(true);
    } else if (shelf === "other") {
      html += otherSection(false);
    } else if (shelf === "listening") {
      html += cards(books.slice().sort(byTitle));
    } else if (shelf === "recommended") {
      html += cards(books.slice().sort(byOrder));
    } else if (shelf === "majority-report" || shelf === "democracy-now") {
      html += cards(books.slice().sort(byShelfDate));
    } else {
      html += cards(books.slice().sort(byTitle));
    }

    html += libraryPanel();
    main.innerHTML = html;
    Array.prototype.forEach.call(main.querySelectorAll("img.cover"), function (img) {
      img.addEventListener("error", function () {
        var bookEl = img.closest(".book, .grid-book, .sheet") || img.parentNode;
        var title = bookEl.querySelector ? bookEl.querySelector("h3") : null;
        var fallback = document.createElement("div");
        fallback.className = "cover-fallback";
        fallback.textContent = title ? title.textContent : ((bookEl.getAttribute && bookEl.getAttribute("data-title")) || "Book");
        img.replaceWith(fallback);
      });
    });
  }

  function booksOn(id) {
    return catalog.books.filter(function (book) {
      return book.shelves.indexOf(id) !== -1;
    });
  }

  function sectionHead(id, title, count, cls) {
    var closed = !!state.collapsed[id];
    return '<button type="button" class="section-head' + (cls ? " " + cls : "") + '" data-collapse="' + esc(id) + '" aria-expanded="' + !closed + '"><h2>' + esc(title) + '</h2><span class="section-count">' + count + '</span><span class="section-caret" aria-hidden="true">' + (closed ? "▸" : "▾") + "</span></button>";
  }
  function listeningSection() {
    var list = catalog.books.filter(function (b) { return state.listening[b.id]; }).sort(byTitle);
    if (!list.length) return "";
    return '<section class="section listening-section">' + sectionHead("listening", "🎧 Currently listening", list.length) +
      (state.collapsed.listening ? "" : cards(list)) + "</section>";
  }
  function showSection(id, title) {
    var list = booksOn(id).sort(function (a, b) {
      return dateOn(b, id).localeCompare(dateOn(a, id));
    });
    if (!list.length) return "";
    return '<section class="section">' + sectionHead(id, title, list.length) + (state.collapsed[id] ? "" : cards(list)) + "</section>";
  }

  function otherSection(heading) {
    var total = OTHER_ORDER.reduce(function (n, id) { return n + booksOn(id).length; }, 0);
    var html = '<section class="section">';
    if (heading) html += sectionHead("other", "Other", total);
    if (heading && state.collapsed.other) return html + "</section>";
    OTHER_ORDER.forEach(function (id) {
      var list = booksOn(id).sort(byOrder);
      if (!list.length) return;
      html += authorBlock(id, list.length) + (state.collapsed["other:" + id] ? "" : cards(list));
    });
    html += "</section>";
    return html;
  }

  function recommendedSection(heading) {
    var list = booksOn("recommended").sort(byOrder);
    if (!list.length) return "";
    return '<section class="section">' + (heading ? sectionHead("recommended", "Recommended", list.length) : "") + (heading && state.collapsed.recommended ? "" : cards(list)) + "</section>";
  }

  function authorBlock(id, count) {
    var person = catalog.authors[id];
    if (!person) return "";
    if (state.layout !== "full") return sectionHead("other:" + id, person.name, count || 0, "author-head");
    return sectionHead("other:" + id, person.name, count || 0, "author-head") +
      (state.collapsed["other:" + id] ? "" : '<div class="author-card"><p class="years">' + esc(person.years) + '</p><p>' + esc(person.about) + "</p></div>");
  }

  function cards(list) {
    if (state.layout === "grid") return '<div class="book-grid">' + list.map(gridCard).join("") + "</div>";
    return list.map(card).join("");
  }
  function card(book) {
    if (state.layout === "full") return fullCard(book);
    return compactCard(book);
  }
  function gridCard(book) {
    var libby = book.libby || {};
    var st = availState(libby.audiobook || "");
    return '<button type="button" class="grid-book" data-sheet="' + esc(book.id) + '" data-title="' + esc(book.title) + '" aria-label="Open ' + esc(book.title) + " by " + esc(book.author) + '">' +
      '<span class="grid-cover">' + coverHtml(book) +
      '<span class="grid-dot dot-' + st + '" data-avail-dot="' + esc(libby.audiobook || "") + '" aria-hidden="true"></span>' +
      (state.saved[book.id] ? '<span class="grid-star" aria-hidden="true">★</span>' : "") +
      (state.listening[book.id] ? '<span class="grid-listening" aria-hidden="true">🎧' + (state.progress[book.id] ? " " + state.progress[book.id] + "%" : "") + "</span>" : "") + "</span>" +
      '<span class="grid-title">' + esc(book.title) + "</span>" +
      '<span class="grid-author">' + esc(shortAuthor(book.author)) + "</span></button>";
  }
  function shortAuthor(author) {
    var first = String(author || "").split(",")[0].replace(/\s+and\s+.*$/i, "").trim();
    var parts = first.split(/\s+/);
    return parts.length > 1 ? parts[parts.length - 1] : first;
  }
  function openSheet(id) { sheetId = id; paintSheet(); }
  function closeSheet() { sheetId = ""; sheetRoot.innerHTML = ""; }
  function paintSheet() {
    var book = catalog && catalog.books.filter(function (b) { return b.id === sheetId; })[0];
    if (!book) { closeSheet(); return; }
    sheetRoot.innerHTML = '<div class="sheet-backdrop"></div><section class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(book.title) + '" data-title="' + esc(book.title) + '">' +
      '<button type="button" class="sheet-x" data-close-sheet aria-label="Close">✕</button>' +
      '<div class="sheet-head">' + coverHtml(book) + '<div class="sheet-titles"><h3>' + esc(book.title) + "</h3>" +
      '<p class="byline">' + esc(book.author) + (book.year ? " · " + esc(book.year) : "") + "</p></div></div>" +
      detailHtml(book) + "</section>";
    Array.prototype.forEach.call(sheetRoot.querySelectorAll("img.cover"), function (img) {
      img.addEventListener("error", function () {
        var f = document.createElement("div"); f.className = "cover-fallback"; f.textContent = book.title; img.replaceWith(f);
      });
    });
  }

  function coverHtml(book) {
    return book.cover
      ? '<img class="cover" alt="" src="' + esc(book.cover) + '" />'
      : '<div class="cover-fallback">' + esc(book.title) + "</div>";
  }

  function compactCard(book) {
    var open = openId === book.id;
    return (
      '<article class="book book-collapsed' + (open ? " is-open" : "") + '" data-title="' + esc(book.title) + '">' +
        '<div class="book-summary" data-open="' + esc(book.id) + '" role="button" tabindex="0" aria-expanded="' + (open ? "true" : "false") + '">' +
          coverHtml(book) +
          '<span class="book-summary-text">' +
            '<span class="book-summary-title">' + esc(book.title) + "</span>" +
            '<span class="book-summary-author">' + esc(book.author) + (state.listening[book.id] ? ' <span class="listening-badge">🎧' + (state.progress[book.id] ? " " + state.progress[book.id] + "%" : "") + "</span>" : "") + "</span>" +
          "</span>" +
          '<span class="book-summary-end">' +
            '<span class="row-actions">' + actionLinks(book) + '<button type="button" class="fav" data-save="' + esc(book.id) + '" aria-pressed="' + !!state.saved[book.id] + '" aria-label="Favorite ' + esc(book.title) + '">' + (state.saved[book.id] ? "★" : "☆") + "</button></span>" +
            '<span class="chevron" aria-hidden="true"></span>' +
          "</span>" +
        "</div>" +
        (open ? '<div class="book-detail">' + detailHtml(book) + "</div>" : "") +
      "</article>"
    );
  }

  function detailHtml(book) {
    return (
      (book.subtitle ? '<p class="sub">' + esc(book.subtitle) + "</p>" : "") +
      (book.because ? '<p class="because">' + esc(book.because) + "</p>" : "") +
      '<p class="about">' + esc(book.about) + "</p>" +
      heardList(book) +
      (book.libbyNote ? '<p class="note">' + esc(book.libbyNote) + "</p>" : "") +
      (!hasLibby(book) ? '<p class="note">No audiobook in the Free Library Libby catalog yet. The Libby button still opens a search.</p>' : "") +
      '<div class="actions">' + actionLinks(book) + saveButton(book) + listeningButton(book) + "</div>" +
      (state.listening[book.id] ? '<label class="progress-row">Progress <input type="range" min="0" max="100" step="1" value="' + (state.progress[book.id] || 0) + '" data-progress="' + esc(book.id) + '" aria-label="Listening progress percent" /> <span data-progress-out>' + (state.progress[book.id] || 0) + "%</span></label>" : "")
    );
  }
  function listeningButton(book) {
    var on = !!state.listening[book.id];
    return '<button type="button" class="save listening-btn" data-listening="' + esc(book.id) + '" aria-pressed="' + on + '">' + (on ? "🎧 Listening" : "🎧 Mark listening") + "</button>";
  }

  function heardList(book) {
    var showBits = (book.appearances || []).map(function (spot) {
      var show = catalog.shows[spot.show];
      var name = show ? show.full : spot.show;
      var when = formatWhen(spot.date);
      var label = esc(name) + " · " + esc(when);
      var who = spot.guest ? " · " + esc(spot.guest) : "";
      if (safeUrl(spot.url)) {
        return "<li><a href=\"" + esc(spot.url) + "\">" + label + "</a>" + who + "</li>";
      }
      return "<li>" + label + who + "</li>";
    }).join("");
    return showBits ? '<ul class="heard">' + showBits + "</ul>" : "";
  }

  function fullCard(book) {
    var kicker = book.startHere ? "Start here" : (book.year ? String(book.year) : "");
    return (
      '<article class="book" data-title="' + esc(book.title) + '">' +
        coverHtml(book) +
        '<div class="book-body">' +
          (kicker ? '<p class="kicker">' + esc(kicker) + "</p>" : "") +
          "<h3>" + esc(book.title) + "</h3>" +
          (book.subtitle ? '<p class="sub">' + esc(book.subtitle) + "</p>" : "") +
          '<p class="byline">' + esc(book.author) + "</p>" +
          (book.because ? '<p class="because">' + esc(book.because) + "</p>" : "") +
          '<p class="about">' + esc(book.about) + "</p>" +
          heardList(book) +
          (book.libbyNote ? '<p class="note">' + esc(book.libbyNote) + "</p>" : "") +
          (!hasLibby(book) ? '<p class="note">No audiobook in the Free Library Libby catalog yet. The Libby button still opens a search.</p>' : "") +
        "</div>" +
        '<div class="actions">' + actionLinks(book) + saveButton(book) + listeningButton(book) + "</div>" +
      "</article>"
    );
  }

  function availState(mediaId) {
    if (!mediaId) return libraryCode() === (catalog && catalog.libraryDefault) ? "no" : "unknown";
    if (avail.library !== libraryCode()) return "unknown";
    var rec = avail.byId[String(mediaId)];
    if (!rec) return "unknown";
    return rec.a ? "yes" : "no";
  }

  function availSuffix(st) {
    return st === "yes" ? " — available now" : st === "no" ? " — not available right now" : " — availability unknown";
  }

  function logoChip(brand) {
    return '<span class="logo-word">' + brand + '</span><span class="phones" aria-hidden="true">🎧</span>';
  }

  function actionLinks(book) {
    var libby = book.libby || {};
    var st = availState(libby.audiobook || "");
    var href = libby.audiobook ? libbyTitle(libby.audiobook) : libbySearch(book);
    return (
      '<a href="' + esc(href) + '" class="logo-chip avail-' + st + '" data-avail-id="' + esc(libby.audiobook || "") + '" aria-label="Listen to ' + esc(book.title) + ' audiobook in Libby' + availSuffix(st) + '">' + logoChip("libby") + "</a>" +
      '<a href="' + esc(hooplaSearch(book)) + '" class="logo-chip hoopla avail-unknown" aria-label="Search Hoopla for ' + esc(book.title) + ' audiobook — Hoopla availability cannot be checked here">' + logoChip("hoopla") + "</a>"
    );
  }

  function availBar() {
    var when = avail.checkedAt && avail.library === libraryCode()
      ? "checked " + new Date(avail.checkedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
      : availChecking ? "checking…" : availFailed ? "couldn't check from here" : "not checked yet";
    return '<div class="avail-bar"><span class="dot dot-yes"></span>Libby now <span class="dot dot-no"></span>waitlist <span class="dot dot-unknown"></span>unknown · ' + esc(when) +
      ' <button type="button" id="refresh-avail" aria-label="Refresh Libby availability">↻</button></div>';
  }

  function loadAvail() {
    try {
      var parsed = JSON.parse(localStorage.getItem(AVAIL_KEY) || "");
      if (parsed && typeof parsed === "object" && parsed.byId) return parsed;
    } catch (e) {}
    return { library: "", checkedAt: 0, byId: {} };
  }

  function checkAvailability(force) {
    if (!catalog || availChecking) return;
    var code = libraryCode();
    if (!force && avail.library === code && Date.now() - avail.checkedAt < AVAIL_TTL) return;
    var savedIds = [], restIds = [];
    catalog.books.forEach(function (book) {
      var libby = book.libby || {};
      [libby.audiobook].forEach(function (id) {
        if (id) (state.saved[book.id] ? savedIds : restIds).push(String(id));
      });
    });
    var ids = savedIds.concat(restIds);
    if (!ids.length) return;
    availChecking = true;
    paintAvailBar();
    var byId = {};
    var batches = [];
    for (var i = 0; i < ids.length; i += 25) batches.push(ids.slice(i, i + 25));
    var chain = Promise.resolve();
    batches.forEach(function (batch) {
      chain = chain.then(function () {
        return fetch("https://thunder.api.overdrive.com/v2/libraries/" + encodeURIComponent(code) + "/media/availability?x-client-id=dewey", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids: batch }),
        }).then(function (res) {
          if (!res.ok) throw new Error("thunder " + res.status);
          return res.json();
        }).then(function (data) {
          parseAvail(data, byId);
        });
      });
    });
    chain.then(function () {
      avail = { library: code, checkedAt: Date.now(), byId: byId };
      availFailed = false;
      try { localStorage.setItem(AVAIL_KEY, JSON.stringify(avail)); } catch (e) {}
    }).catch(function () {
      availFailed = true;
    }).then(function () {
      availChecking = false;
      paintAvail();
    });
  }

  function parseAvail(data, byId) {
    var items = Array.isArray(data) ? data : (data && (data.items || data.availability || data.results)) || [];
    items.forEach(function (item) {
      if (!item) return;
      var id = item.id || item.mediaId || item.titleId;
      if (!id) return;
      var a = item.availability || item;
      var copies = a.availableCopies != null ? a.availableCopies : a.copiesAvailable;
      var yes = a.isAvailable === true || a.isAlwaysAvailable === true || (copies != null && copies > 0);
      byId[String(id)] = { a: !!yes };
    });
  }

  function paintAvail() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-avail-dot]"), function (el) {
      var st = availState(el.getAttribute("data-avail-dot"));
      el.className = "grid-dot dot-" + st;
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-avail-id]"), function (el) {
      var st = availState(el.getAttribute("data-avail-id"));
      el.classList.remove("avail-yes", "avail-no", "avail-unknown");
      el.classList.add("avail-" + st);
    });
    paintAvailBar();
  }

  function paintAvailBar() {
    var bar = main.querySelector(".avail-bar");
    if (bar) bar.outerHTML = availBar();
  }

  function link(href, label, aria, extra, availId) {
    return '<a href="' + esc(href) + '" aria-label="' + esc(aria) + '"' + (extra ? ' class="' + extra + '"' : "") +
      (availId != null ? ' data-avail-id="' + esc(availId) + '"' : "") + ">" + esc(label) + "</a>";
  }

  function saveButton(book) {
    var on = !!state.saved[book.id];
    return '<button type="button" class="save" data-save="' + esc(book.id) + '" aria-pressed="' + on + '">' + (on ? "Saved" : "Save") + "</button>";
  }

  function libbyTitle(id) {
    return "https://libbyapp.com/library/" + libraryCode() + "/everything/page-1/" + encodeURIComponent(id);
  }

  function libbySearch(book) {
    return "https://libbyapp.com/search/" + libraryCode() + "/search/query-" + encodeURIComponent(book.title) + "/page-1";
  }

  function hooplaQuery(book) {
    var name = book.searchAuthor || String(book.author).split(",")[0];
    return book.title + " " + name;
  }
  function hooplaSearch(book) {
    return "https://www.hoopladigital.com/search?scope=everything&q=" + encodeURIComponent(hooplaQuery(book));
  }
  function libraryPanel() {
    var code = libraryCode();
    var named = code === catalog.libraryDefault ? catalog.libraryName : code;
    return (
      '<details class="library"><summary>Libby card: ' + esc(named) + "</summary>" +
      "<p>Libby chip colors are live audiobook availability at your library (green = borrow now, red = waitlist or not in the catalog). Hoopla has no public availability check, so its chip stays grey — tap it to search. These Libby links open the Free Library of Philadelphia. If another card is the one with the book, paste that library’s short code. It is the last word of the Libby page, like freelibrary in libbyapp.com/library/freelibrary.</p>" +
      '<div class="library-row"><input id="library-code" value="' + esc(code) + '" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Libby library code" />' +
      '<button type="button" id="apply-library">Use this card</button></div></details>'
    );
  }

  function hasLibby(book) {
    var libby = book.libby || {};
    return !!libby.audiobook;
  }

  function latestDate(book) {
    var best = "";
    (book.appearances || []).forEach(function (spot) {
      if (spot.date > best) best = spot.date;
    });
    return best;
  }

  function byOrder(a, b) {
    return (a.order || 0) - (b.order || 0);
  }

  function dateOn(book, showId) {
    var best = "";
    (book.appearances || []).forEach(function (spot) {
      if (spot.show === showId && spot.date > best) best = spot.date;
    });
    return best || latestDate(book);
  }

  function byTitle(a, b) {
    return a.title.localeCompare(b.title);
  }

  function byShelfDate(a, b) {
    return dateOn(b, shelf).localeCompare(dateOn(a, shelf));
  }

  function formatWhen(iso) {
    var parts = String(iso || "").split("-");
    if (parts.length < 2) return iso || "";
    var month = MONTHS[Number(parts[1]) - 1] || "";
    if (!parts[2]) return month + " " + parts[0];
    return month + " " + Number(parts[2]) + ", " + parts[0];
  }

  function safeUrl(url) {
    return /^https:\/\//.test(url || "");
  }

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
})();
