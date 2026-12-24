(function () {
  "use strict";

  var KEY = "guest-books-v1";
  var SHELVES = [
    { id: "all", label: "All" },
    { id: "latest", label: "Latest" },
    { id: "mine", label: "My library" },
    { id: "majority-report", label: "Majority Report" },
    { id: "democracy-now", label: "Democracy Now" },
    { id: "other", label: "Other" },
    { id: "recommended", label: "Recommended" },
    { id: "saved", label: "Saved" },
    { id: "listening", label: "🎧 Listening" },
    { id: "reading", label: "📖 Reading" },
  ];
  var OTHER = { graeber: true, gramsci: true, parenti: true };
  var OTHER_ORDER = ["graeber", "gramsci", "parenti"];
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  var AVAIL_KEY = "guest-books-avail-v1";
  var AVAIL_TTL = 6 * 60 * 60 * 1000;
  var catalog = null;
  var mine = null;
  var mineItems = [];
  var mineByBook = {};
  var avail = loadAvail();
  var availChecking = false;
  var availFailed = false;
  var state = loadState();
  var shelf = "all";
  var openId = "";
  var sheetId = "";
  var shelfEdit = false;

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
    if (event.target.closest(".row-actions a, a.lib-badge, a.mine-track, a.mine-wait")) return;
    if (event.target.closest("[data-latest-avail]")) {
      state.latestAvail = !state.latestAvail;
      persist(); render(); return;
    }
    if (event.target.closest("[data-collapse-notavail]")) {
      state.collapsed["not-available"] = state.collapsed["not-available"] === false ? true : false;
      persist(); render(); return;
    }
    var colBtn = event.target.closest("[data-collapse]");
    if (colBtn) {
      var cid = colBtn.getAttribute("data-collapse");
      if (state.collapsed[cid]) delete state.collapsed[cid]; else state.collapsed[cid] = true;
      persist(); render(); return;
    }
    var listenBtn = event.target.closest("[data-listening]");
    if (listenBtn) { toggleListening(listenBtn.getAttribute("data-listening")); return; }
    var readBtn = event.target.closest("[data-reading]");
    if (readBtn) { toggleReading(readBtn.getAttribute("data-reading")); return; }
    var doneBtn = event.target.closest("[data-read]");
    if (doneBtn) { toggleRead(doneBtn.getAttribute("data-read")); return; }
    if (event.target.closest("[data-shelf-edit]")) { shelfEdit = !shelfEdit; render(); return; }
    if (event.target.closest("[data-add-row]")) { addShelfRow(); return; }
    var addDiv = event.target.closest("[data-add-divider]");
    if (addDiv) { addShelfDivider(addDiv.getAttribute("data-add-divider")); return; }
    var delRow = event.target.closest("[data-del-row]");
    if (delRow) { deleteShelfRow(delRow.getAttribute("data-del-row")); return; }
    var delSeg = event.target.closest("[data-del-seg]");
    if (delSeg) { deleteShelfSegment(delSeg.getAttribute("data-del-seg")); return; }
    var addCat = event.target.closest("[data-add-catalog]");
    if (addCat) { addToShelf(addCat.getAttribute("data-add-catalog")); return; }
    if (event.target.closest("[data-add-manual]")) { addManualBook(); return; }
    var spine = event.target.closest("[data-spine]");
    if (spine) {
      spine.classList.add("is-pulled");
      var sid = spine.getAttribute("data-spine");
      setTimeout(function () { openSheet(sid); }, 260);
      return;
    }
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
    var llBtn = event.target.closest("[data-last-now]");
    if (llBtn) { state.lastListened[llBtn.getAttribute("data-last-now")] = new Date().toISOString(); persist(); render(); return; }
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
    var readBtn = event.target.closest("[data-reading]");
    if (readBtn) { toggleReading(readBtn.getAttribute("data-reading")); return; }
    var doneBtn = event.target.closest("[data-read]");
    if (doneBtn) { toggleRead(doneBtn.getAttribute("data-read")); return; }
    var moveBtn = event.target.closest("[data-move-book]");
    if (moveBtn) {
      var sel = sheetRoot.querySelector("[data-move-target]");
      if (sel && sel.value) moveBookToSegment(moveBtn.getAttribute("data-move-book"), sel.value);
      return;
    }
    if (event.target.closest("[data-remove-shelf]")) { removeFromShelf(sheetId); return; }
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
    if (event.target.id === "shelf-search") {
      var q2 = event.target.value.trim().toLowerCase();
      var box = document.getElementById("shelf-results");
      if (box) {
        box.innerHTML = !q2 ? "" : catalog.books.filter(function (b) {
          return (b.title + " " + b.author).toLowerCase().indexOf(q2) !== -1;
        }).slice(0, 8).map(function (b) {
          return '<button type="button" class="save shelf-result" data-add-catalog="' + esc(b.id) + '">+ ' + esc(b.title) + " · " + esc(shortAuthor(b.author)) + "</button>";
        }).join("");
      }
      return;
    }
    var slider = event.target.closest("[data-progress]");
    if (!slider) return;
    var id = slider.getAttribute("data-progress");
    state.progress[id] = Math.max(0, Math.min(100, Number(slider.value) || 0));
    if (!state.listening[id]) state.listening[id] = true;
    persist();
    var out = slider.parentNode && slider.parentNode.querySelector("[data-progress-out]");
    if (out) out.textContent = state.progress[id] + "%";
  });
  main.addEventListener("change", function (event) {
    var ll = event.target.closest("[data-last-listened]");
    if (ll) { if (ll.value) state.lastListened[ll.getAttribute("data-last-listened")] = new Date(ll.value).toISOString(); persist(); render(); return; }
    var rowLabel = event.target.closest("[data-row-label]");
    if (rowLabel) {
      var row = findRow(rowLabel.getAttribute("data-row-label"));
      if (row) { row.label = rowLabel.value.trim() || row.label; persist(); render(); }
      return;
    }
    var segLabel = event.target.closest("[data-seg-label]");
    if (segLabel) {
      var seg = findSegment(segLabel.getAttribute("data-seg-label"));
      if (seg) { seg.label = segLabel.value.trim() || seg.label; persist(); render(); }
    }
  });
  function toggleReading(id) {
    if (state.reading[id]) delete state.reading[id]; else state.reading[id] = true;
    persist(); render(); if (sheetId) paintSheet();
  }
  function toggleRead(id) {
    if (state.read[id]) { delete state.read[id]; removeFromShelf(id, true); }
    else { state.read[id] = true; delete state.reading[id]; addToShelf(id, true); }
    persist(); render(); if (sheetId) paintSheet();
  }
  function toggleListening(id) {
    if (state.listening[id]) delete state.listening[id]; else state.listening[id] = true;
    persist(); render(); if (sheetId) paintSheet();
  }
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && sheetId) closeSheet();
  });

  Promise.all([
    fetch("books.json").then(function (res) {
      if (!res.ok) throw new Error("catalog");
      return res.json();
    }),
    fetch("my-shelf.json").then(function (res) {
      return res.ok ? res.json() : null;
    }).catch(function () { return null; }),
  ]).then(function (pair) {
    catalog = pair[0];
    mine = pair[1];
    indexMine();
    render();
    checkAvailability(false);
  }).catch(function () {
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
        lastListened: parsed.lastListened && typeof parsed.lastListened === "object" ? parsed.lastListened : {},
        collapsed: parsed.collapsed && typeof parsed.collapsed === "object" ? parsed.collapsed : {},
        reading: parsed.reading && typeof parsed.reading === "object" ? parsed.reading : {},
        read: parsed.read && typeof parsed.read === "object" ? parsed.read : {},
        manualBooks: parsed.manualBooks && typeof parsed.manualBooks === "object" ? parsed.manualBooks : {},
        shelf: parsed.shelf && Array.isArray(parsed.shelf.rows) ? parsed.shelf : starterShelf(),
        latestAvail: parsed.latestAvail === true,
        layout: ["list","grid","full","shelf"].indexOf(parsed.layout) !== -1 ? parsed.layout : (parsed.compact === false ? "full" : "list"),
      };
    } catch (e) {
      return { version: 1, saved: {}, library: "", compact: true, layout: "list", listening: {}, progress: {}, lastListened: {}, collapsed: {}, reading: {}, read: {}, manualBooks: {}, shelf: starterShelf(), latestAvail: false };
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
      lastListened: state.lastListened || {},
      collapsed: state.collapsed || {},
      reading: state.reading || {},
      read: state.read || {},
      manualBooks: state.manualBooks || {},
      shelf: state.shelf || starterShelf(),
      latestAvail: state.latestAvail === true,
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
    if (shelf === "mine") return !!mineByBook[book.id];
    if (shelf === "saved") return !!state.saved[book.id];
    if (shelf === "listening") return !!state.listening[book.id];
    if (shelf === "reading") return !!state.reading[book.id];
    if (shelf === "all") return true;
    if (shelf === "latest") return (book.appearances || []).length > 0;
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
      ? savedCount + " saved · Libby, Hoopla & Spotify"
      : "From the shows, onto your library card";

    if (state.layout === "shelf" && !q && shelf !== "mine" && shelf !== "latest") {
      main.innerHTML = availBar() + shelfHtml();
      return;
    }
    var html = availBar();
    var intro = !q && state.layout === "full" && catalog.intros && catalog.intros[shelf];
    if (intro) html += '<p class="blurb">' + esc(intro) + "</p>";
    if (shelf === "mine" && !q) {
      html += mineBoard();
    } else if (shelf === "latest") {
      html += latestBoard(books);
    } else if (!books.length) {
      html += '<p class="empty">' + (q ? "Nothing matches that search." : shelf === "listening" ? "Nothing marked listening yet — open a book and tap 🎧 Listening." : shelf === "reading" ? "Nothing marked reading yet — open a book and tap 📖 Reading." : "Nothing on this shelf yet.") + "</p>";
    } else if (q) {
      html += cards(books.filter(hasAudio).slice().sort(byTitle));
      html += notAvailableSection(books);
    } else if (shelf === "all") {
      html += mineSection();
      html += listeningSection();
      html += readingSection();
      html += showSection("majority-report", "Majority Report");
      html += showSection("democracy-now", "Democracy Now");
      html += otherSection(true);
      html += recommendedSection(true);
      html += notAvailableSection(catalog.books);
    } else if (shelf === "other") {
      html += otherSection(false);
      html += notAvailableSection(books);
    } else if (shelf === "listening" || shelf === "reading") {
      html += cards(books.slice().sort(byTitle));
    } else if (shelf === "recommended") {
      html += cards(books.filter(hasAudio).slice().sort(byOrder));
      html += notAvailableSection(books);
    } else if (shelf === "majority-report" || shelf === "democracy-now") {
      html += cards(books.filter(hasAudio).slice().sort(byShelfDate));
      html += notAvailableSection(books);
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
      return book.shelves.indexOf(id) !== -1 && hasAudio(book);
    });
  }
  function hasAudio(book) {
    return !!((book.libby && book.libby.audiobook) || (book.hoopla && book.hoopla.audiobook) || spotifyUrl(book));
  }
  function spotifyUrl(book) {
    var sp = book.spotify || {};
    var url = typeof sp === "string" ? sp : sp.url || sp.audiobook || "";
    return /^https:\/\/open\.spotify\.com\/(album|show)\//.test(url) ? url : "";
  }
  // Latest: every guest book, newest air date first. Books with no verified
  // audiobook stay in the list, tagged "Not available"; the "Available only"
  // switch (saved in localStorage) hides them to find the newest listenable one.
  function latestBoard(books) {
    var all = books.slice().sort(function (a, b) {
      return latestDate(b).localeCompare(latestDate(a)) || byTitle(a, b);
    });
    var gone = all.filter(function (b) { return !hasAudio(b); }).length;
    var list = state.latestAvail ? all.filter(hasAudio) : all;
    var html = '<div class="latest-bar"><button type="button" class="latest-toggle" data-latest-avail role="switch" aria-checked="' + !!state.latestAvail + '"><span class="latest-box" aria-hidden="true"></span>Available only</button>' +
      '<span class="latest-count">' + list.length + (state.latestAvail ? " available" : " books") + " · newest aired first" + (state.latestAvail ? (gone ? " · " + gone + " hidden" : "") : (gone ? " · " + gone + " not available" : "")) + "</span></div>";
    if (!list.length) return html + '<p class="empty">Nothing available matches yet.</p>';
    return html + cards(list);
  }
  function latestMeta(book) {
    var spot = null;
    (book.appearances || []).forEach(function (a) { if (!spot || a.date > spot.date) spot = a; });
    var show = spot && catalog.shows && catalog.shows[spot.show] ? catalog.shows[spot.show].name : "";
    var ok = hasAudio(book);
    return '<span class="latest-tag ' + (ok ? "yes" : "no") + '">' + (ok ? "Available" : "Not available") + "</span>" +
      (spot ? " " + formatWhen(spot.date) + (show ? " · " + esc(show) : "") : "");
  }
  function notAvailableSection(pool) {
    var list = (pool || []).filter(function (b) { return !hasAudio(b); }).sort(byTitle);
    if (!list.length) return "";
    var open = state.collapsed["not-available"] === false;
    return '<section class="section not-available"><button type="button" class="section-head" data-collapse-notavail aria-expanded="' + open + '"><h2>Audiobook not available</h2><span class="section-count">' + list.length + '</span><span class="section-caret" aria-hidden="true">' + (open ? "▾" : "▸") + "</span></button>" +
      (open ? '<p class="note">No verified audiobook on Libby, Hoopla, or Spotify yet.</p>' + cards(list) : "") + "</section>";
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
  function readingSection() {
    var list = catalog.books.filter(function (b) { return state.reading[b.id]; }).sort(byTitle);
    if (!list.length) return "";
    return '<section class="section">' + sectionHead("reading", "📖 Currently reading", list.length) +
      (state.collapsed.reading ? "" : cards(list)) + "</section>";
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
       (libby.audiobook ? '<span class="grid-dot dot-' + st + '" data-avail-dot="' + esc(libby.audiobook) + '" aria-hidden="true"></span>' : "") +
      (state.saved[book.id] ? '<span class="grid-star" aria-hidden="true">★</span>' : "") +
      (state.reading[book.id] ? '<span class="grid-reading" aria-hidden="true">📖</span>' : "") +
      (state.listening[book.id] ? '<span class="grid-listening" aria-hidden="true">🎧' + (state.progress[book.id] ? " " + state.progress[book.id] + "%" : "") + "</span>" : "") + "</span>" +
      '<span class="grid-title">' + esc(book.title) + "</span>" +
      '<span class="grid-author">' + esc(shortAuthor(book.author)) + "</span>" +
      (shelf === "latest" ? '<span class="grid-meta"><span class="latest-tag ' + (hasAudio(book) ? "yes" : "no") + '">' + (hasAudio(book) ? "Available" : "Not available") + "</span></span>" : "") +
"</button>";
  }
  function shortAuthor(author) {
    var first = String(author || "").split(",")[0].replace(/\s+and\s+.*$/i, "").trim();
    var parts = first.split(/\s+/);
    return parts.length > 1 ? parts[parts.length - 1] : first;
  }
  function openSheet(id) { sheetId = id; paintSheet(); }
  function closeSheet() { sheetId = ""; sheetRoot.innerHTML = ""; }
  function paintSheet() {
    var book = catalog && shelfBook(sheetId);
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

  function starterShelf() {
    return { rows: [
      { id: "row-read", label: "Read", segments: [
        { id: "seg-favorites", label: "Favorites", bookIds: [] },
        { id: "seg-other", label: "Other", bookIds: [] },
      ] },
      { id: "row-next", label: "Next shelf", segments: [
        { id: "seg-group", label: "Group", bookIds: [] },
      ] },
    ] };
  }
  function uid(prefix) { return prefix + "-" + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); }
  function findRow(id) { return (state.shelf.rows || []).filter(function (r) { return r.id === id; })[0]; }
  function findSegment(id) {
    var found = null;
    (state.shelf.rows || []).forEach(function (row) { row.segments.forEach(function (seg) { if (seg.id === id) found = seg; }); });
    return found;
  }
  function onShelf(id) {
    return (state.shelf.rows || []).some(function (row) {
      return row.segments.some(function (seg) { return seg.bookIds.indexOf(id) !== -1; });
    });
  }
  function shelfBook(id) {
    var book = catalog && catalog.books.filter(function (b) { return b.id === id; })[0];
    if (book) return book;
    var manual = state.manualBooks[id];
    return manual ? { id: id, title: manual.title, author: manual.author, about: "Added by you.", shelves: [], appearances: [] } : null;
  }
  function addToShelf(id, silent) {
    if (!state.shelf.rows || !state.shelf.rows.length) state.shelf = starterShelf();
    if (!onShelf(id)) state.shelf.rows[0].segments[0].bookIds.push(id);
    state.read[id] = true;
    persist();
    if (!silent) render();
  }
  function removeFromShelf(id, silent) {
    (state.shelf.rows || []).forEach(function (row) {
      row.segments.forEach(function (seg) {
        seg.bookIds = seg.bookIds.filter(function (x) { return x !== id; });
      });
    });
    if (!silent) { persist(); render(); if (sheetId) paintSheet(); }
  }
  function moveBookToSegment(id, segId) {
    removeFromShelf(id, true);
    var seg = findSegment(segId);
    if (seg) seg.bookIds.push(id);
    state.read[id] = true;
    persist(); render(); if (sheetId) paintSheet();
  }
  function addShelfRow() {
    state.shelf.rows.push({ id: uid("row"), label: "New row", segments: [{ id: uid("seg"), label: "Group", bookIds: [] }] });
    persist(); render();
  }
  function addShelfDivider(rowId) {
    var row = findRow(rowId);
    if (row) row.segments.push({ id: uid("seg"), label: "Subgroup", bookIds: [] });
    persist(); render();
  }
  function deleteShelfRow(rowId) {
    state.shelf.rows = state.shelf.rows.filter(function (r) { return r.id !== rowId; });
    persist(); render();
  }
  function deleteShelfSegment(segId) {
    (state.shelf.rows || []).forEach(function (row) {
      row.segments = row.segments.filter(function (seg) { return seg.id !== segId; });
      if (!row.segments.length) row.segments.push({ id: uid("seg"), label: "Group", bookIds: [] });
    });
    persist(); render();
  }
  function addManualBook() {
    var titleEl = document.getElementById("manual-title");
    var authorEl = document.getElementById("manual-author");
    var title = String(titleEl && titleEl.value || "").trim();
    if (!title) { if (titleEl) titleEl.focus(); return; }
    var id = uid("manual");
    state.manualBooks[id] = { title: title, author: String(authorEl && authorEl.value || "").trim() || "Unknown" };
    addToShelf(id);
  }
  var SPINE_COLORS = ["#7f1d2d", "#14532d", "#1e3a5f", "#713f12", "#4a044e", "#7c2d12", "#164e63", "#3f3f46", "#831843", "#365314"];
  function spineColor(id) {
    var h = 0;
    for (var i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
    return SPINE_COLORS[h % SPINE_COLORS.length];
  }
  function spineHtml(id) {
    var book = shelfBook(id);
    if (!book) return "";
    return '<button type="button" class="spine" data-spine="' + esc(id) + '" style="background:' + spineColor(id) + '" aria-label="Pull out ' + esc(book.title) + " by " + esc(book.author) + '">' +
      '<span class="spine-title">' + esc(book.title) + '</span><span class="spine-author">' + esc(shortAuthor(book.author)) + "</span></button>";
  }
  function shelfHtml() {
    var readCount = Object.keys(state.read).filter(function (id) { return state.read[id]; }).length;
    var html = '<div class="shelf-toolbar"><strong>📚 Bookshelf</strong><span>' + readCount + ' read</span>' +
      '<button type="button" class="save" data-shelf-edit aria-pressed="' + shelfEdit + '">' + (shelfEdit ? "Done" : "✎ Edit shelf") + "</button></div>";
    if (shelfEdit) {
      html += '<div class="shelf-add"><input id="shelf-search" type="search" placeholder="Add read book from catalog…" aria-label="Search catalog to add" />' +
        '<div id="shelf-results"></div>' +
        '<div class="manual-row"><input id="manual-title" placeholder="Manual title" aria-label="Manual book title" />' +
        '<input id="manual-author" placeholder="Author" aria-label="Manual book author" />' +
        '<button type="button" class="save" data-add-manual>+ Add</button></div>' +
        '<button type="button" class="save" data-add-row>+ Row</button></div>';
    }
    (state.shelf.rows || []).forEach(function (row) {
      html += '<section class="shelf-row">';
      if (shelfEdit) {
        html += '<div class="shelf-row-head"><input value="' + esc(row.label) + '" data-row-label="' + esc(row.id) + '" aria-label="Row label" />' +
          '<button type="button" class="save" data-add-divider="' + esc(row.id) + '">+ Divider</button>' +
          '<button type="button" class="save" data-del-row="' + esc(row.id) + '" aria-label="Delete row">✕</button></div>';
      } else {
        html += '<h2 class="shelf-label">' + esc(row.label) + "</h2>";
      }
      html += '<div class="shelf-segments">';
      row.segments.forEach(function (seg, idx) {
        if (idx > 0) html += '<div class="shelf-divider" aria-hidden="true"></div>';
        html += '<div class="shelf-segment">';
        if (shelfEdit) {
          html += '<div class="seg-head"><input value="' + esc(seg.label) + '" data-seg-label="' + esc(seg.id) + '" aria-label="Subgroup label" />' +
            '<button type="button" class="save" data-del-seg="' + esc(seg.id) + '" aria-label="Delete divider segment">✕</button></div>';
        } else if (row.segments.length > 1 || seg.label) {
          html += '<div class="seg-label">' + esc(seg.label) + "</div>";
        }
        html += '<div class="spines">' + seg.bookIds.map(spineHtml).join("") +
          (seg.bookIds.length ? "" : '<span class="shelf-empty">empty</span>') + "</div></div>";
      });
      html += '</div><div class="shelf-board" aria-hidden="true"></div></section>';
    });
    if (!readCount) html += '<p class="empty">No read books yet — mark one ✓ Read, or ✎ Edit shelf to add. Rename the starter rows/groups to yours.</p>';
    return html;
  }
  function indexMine() {
    mineItems = [];
    mineByBook = {};
    if (!mine || !catalog) return;
    var byLibby = {};
    var byHoopla = {};
    catalog.books.forEach(function (book) {
      var id = book.libby && book.libby.audiobook;
      if (id) byLibby[String(id)] = book;
      var hoopla = book.hoopla || {};
      if (hoopla.audiobook) byHoopla[String(hoopla.audiobook)] = book;
      if (hoopla.ebook && !byHoopla[String(hoopla.ebook)]) byHoopla[String(hoopla.ebook)] = book;
    });
    (mine.entries || []).forEach(function (entry) {
      var kind = entry.status === "loan" ? "loan" : "hold";
      var book = entry.source === "hoopla"
        ? byHoopla[String(entry.hooplaId || "")] || null
        : byLibby[String(entry.libbyId || "")] || null;
      var item = { kind: kind, entry: entry, book: book };
      mineItems.push(item);
      if (book && !mineByBook[book.id]) mineByBook[book.id] = item;
    });
  }

  function mineItem(book) {
    return book && mineByBook[book.id];
  }

  function dueLabel(iso) {
    var parts = String(iso || "").split("-");
    if (parts.length < 3) return "";
    var month = MONTHS[Number(parts[1]) - 1] || "";
    return month + " " + Number(parts[2]);
  }

  function waitWeeksOf(entry) {
    if (entry.waitWeeks) return Number(entry.waitWeeks) || 0;
    var m = String(entry.waitLabel || "").match(/(\d+(?:\.\d+)?)\s*wk/);
    return m ? Number(m[1]) : 0;
  }
  function estWaitDate(entry) {
    // Libby's ~wk is its estimated wait until the hold is delivered to you,
    // as of the my-shelf check date. Show the rough calendar date too.
    var weeks = waitWeeksOf(entry);
    var base = mine && mine.checked ? new Date(mine.checked) : null;
    if (!weeks || !base || isNaN(base.getTime())) return "";
    var d = new Date(base.getTime() + weeks * 7 * 86400000);
    return "~" + MONTHS[d.getMonth()] + " " + d.getDate();
  }
  function waitText(entry, compact) {
    var weeks = waitWeeksOf(entry);
    if (!weeks) return entry.waitLabel ? (compact ? "est " + entry.waitLabel : "est. " + entry.waitLabel + " wait") : "";
    var when = estWaitDate(entry);
    if (compact) return "est ~" + weeks + "wk" + (when ? " · " + when : "");
    return "est. ~" + weeks + " wk wait" + (when ? " · " + when : "");
  }
  function mineText(item) {
    var entry = item.entry || {};
    if (item.kind === "loan") return "On loan · due " + dueLabel(entry.due);
    if (entry.status === "suspended") return "My hold, paused · #" + entry.position + " in line";
    var wait = waitText(entry);
    return "My hold · #" + entry.position + " in line" + (wait ? " · " + wait : "");
  }

  function mineHref(item) {
    var entry = item.entry || {};
    if (entry.source === "spotify") return entry.spotifyUrl || entry.url || "#";
    if (entry.source === "hoopla") {
      return entry.hooplaId
        ? "https://www.hoopladigital.com/title/" + encodeURIComponent(entry.hooplaId)
        : "https://www.hoopladigital.com/my/hoopla";
    }
    if (item.kind === "loan") return libbyTitle(entry.libbyId);
    return "https://libbyapp.com/shelf/holds";
  }

  function serviceName(item) {
    var src = item && item.entry && item.entry.source;
    return src === "hoopla" ? "Hoopla" : src === "spotify" ? "Spotify" : "Libby";
  }
  function mineBadge(book) {
    var item = mineItem(book);
    if (!item) return "";
    var text = mineText(item);
    var cls = "lib-badge" + (item.kind === "loan" ? " is-loan" : item.entry.status === "suspended" ? " is-paused" : " is-hold");
    var aria = item.kind === "loan"
      ? "Open " + book.title + " in Libby, " + text
      : "Open Libby holds, " + book.title + ", " + text;
    return '<a class="' + cls + '" href="' + esc(mineHref(item)) + '" aria-label="' + esc(aria) + '">' + esc(text) + "</a>";
  }

  function formatChecked(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    try {
      return new Intl.DateTimeFormat("en-US", {
        timeZone: "America/New_York",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }).format(d);
    } catch (e) {
      return String(iso);
    }
  }

  function hooplaStatusLine() {
    var acct = null;
    ((mine && mine.accounts) || []).forEach(function (item) {
      if (item.source === "hoopla") acct = item;
    });
    if (!acct) return "";
    var borrowed = mineItems.filter(function (item) {
      return item.entry.source === "hoopla" && item.kind === "loan";
    }).length;
    if (!borrowed && acct.borrowed) borrowed = Number(acct.borrowed) || 0;
    var holds = mineItems.filter(function (item) {
      return item.entry.source === "hoopla" && item.kind === "hold";
    }).length;
    var left = acct.borrowsLeft;
    if (!borrowed && !holds && !(Number(acct.favorites) || 0)) {
      return "Hoopla: nothing borrowed" + (left != null ? " · " + left + " left this month" : "");
    }
    var bits = [borrowed + " borrowed"];
    if (holds) bits.push(holds + " on hold");
    if (left != null) bits.push(left + " left this month");
    return "Hoopla: " + bits.join(" · ");
  }

  function mineIntro() {
    if (!mine) return "";
    var libby = null;
    ((mine.accounts) || []).forEach(function (item) {
      if (item.source === "libby" && !libby) libby = item;
    });
    var when = formatChecked(mine.checked);
    var card = libby && libby.cardEnding ? " · ···" + libby.cardEnding : "";
    var html = '<p class="mine-meta">Checked ' + esc(when) + esc(card) + "</p>";
    var hoopla = hooplaStatusLine();
    if (hoopla) html += '<p class="mine-meta">' + esc(hoopla) + "</p>";
    return html;
  }

  function mineTitle(item) {
    return (item.book && item.book.title) || (item.entry && item.entry.title) || "Book";
  }


  function mineCover(item) {
    var book = item.book;
    var inner = book ? coverHtml(book) : '<div class="cover-fallback">' + esc(mineTitle(item)) + "</div>";
    return book
      ? '<button type="button" class="mine-cover" data-sheet="' + esc(book.id) + '" aria-label="Open ' + esc(book.title) + '">' + inner + "</button>"
      : '<span class="mine-cover">' + inner + "</span>";
  }
  function lastListenedHtml(item) {
    var book = item.book; if (!book) return "";
    var iso = state.lastListened[book.id] || item.entry.lastListened || "";
    var label = iso ? "last " + formatChecked(iso) : "last listened —";
    var val = iso ? new Date(iso).toISOString().slice(0, 16) : "";
    return '<span class="mine-last"><span>' + esc(label) + '</span><input type="datetime-local" value="' + esc(val) + '" data-last-listened="' + esc(book.id) + '" aria-label="Last listened date and time" /><button type="button" class="save" data-last-now="' + esc(book.id) + '">now</button></span>';
  }
  function mineQuickLinks(item) {
    // Thin verified-only quick links for the blank space in My library rows:
    // Libby/Hoopla audiobook ids from the catalog, or the id on his own
    // loan/hold entry. No id = no chip (unverified is not absent).
    var book = item.book, entry = item.entry || {}, out = "";
    var libbyId = (book && book.libby && book.libby.audiobook) ||
      (entry.source !== "hoopla" && entry.source !== "spotify" ? entry.libbyId : "");
    if (libbyId) {
      var st = availState(libbyId);
      out += '<a class="quick-link avail-' + st + '" href="' + esc(libbyTitle(libbyId)) + '" data-avail-id="' + esc(libbyId) + '" aria-label="Open ' + esc(mineTitle(item)) + ' audiobook in Libby' + availSuffix(st) + '">libby</a>';
    }
    var hooplaId = (book && hooplaTitleId(book)) ||
      (entry.source === "hoopla" && /^\d+$/.test(String(entry.hooplaId || "")) ? String(entry.hooplaId) : "");
    if (hooplaId) {
      out += '<a class="quick-link hoopla" href="https://www.hoopladigital.com/title/' + encodeURIComponent(hooplaId) + '" target="_blank" rel="noopener" aria-label="Open ' + esc(mineTitle(item)) + ' in the Hoopla app">hoopla</a>';
    }
    return out ? '<span class="quick-links">' + out + "</span>" : "";
  }
  function ongoingRow(item) {
    var entry = item.entry || {};
    var pct = Math.max(0, Math.min(100, Number(entry.percent) || 0));
    var due = entry.due ? "due " + dueLabel(entry.due) : "";
    var meta = pct + "%" + (due ? " · " + due : "");
    return '<div class="mine-track">' + mineCover(item) +
      '<span class="mine-track-copy"><span class="mine-track-top"><span class="mine-track-title">' + esc(mineTitle(item)) + "</span>" + mineQuickLinks(item) + '<span class="mine-meta-right">' + esc(meta) + "</span></span>" +
      '<span class="mine-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><span style="width:' + pct + '%"></span></span>' +
      lastListenedHtml(item) + "</span></div>";
  }
  function waitNote(entry) {
    if (entry.status === "suspended") return "paused";
    return waitText(entry, true);
  }
  function waitRow(item) {
    var entry = item.entry || {};
    var note = waitNote(entry);
    return '<div class="mine-wait">' + mineCover(item) +
      '<span class="mine-wait-copy"><span class="mine-track-top"><span class="mine-track-title"><span class="mine-pos' + (entry.status === "suspended" ? " is-paused" : "") + '">#' + esc(entry.position) + "</span> " + esc(mineTitle(item)) + '</span>' +
      mineQuickLinks(item) + (note ? '<span class="mine-meta-right">' + esc(note) + "</span>" : "") + "</span></span></div>";
  }
  function mineGroup(title, items, rowFn, note) {
    var html = '<h3 class="mine-group">' + esc(title) + (note ? ' <span class="mine-group-note">' + esc(note) + "</span>" : "") + "</h3>";
    if (!items.length) return html + '<p class="mine-meta">None right now.</p>';
    return html + items.map(rowFn).join("");
  }

  function mineBoard() {
    if (!mine) return '<p class="empty">No library check yet.</p>';
    var ongoing = mineItems.filter(function (item) { return item.kind === "loan"; });
    var waiting = mineItems.filter(function (item) { return item.kind !== "loan"; });
    return mineIntro() + mineGroup("Ongoing", ongoing, ongoingRow) + mineGroup("My holds", waiting, waitRow, "books I\u2019ve put on hold \u00b7 # = place in line \u00b7 est. wk = Libby\u2019s estimated wait until it\u2019s delivered to me");
  }

  function mineSection() {
    if (!mine) return "";
    var count = mineItems.length;
    return '<section class="section mine-section">' + sectionHead("mine", "My library", count) +
      (state.collapsed.mine ? "" : mineBoard()) + "</section>";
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
            '<span class="book-summary-author">' + esc(book.author) + (state.reading[book.id] ? ' <span class="listening-badge">📖</span>' : "") + (state.listening[book.id] ? ' <span class="listening-badge">🎧' + (state.progress[book.id] ? " " + state.progress[book.id] + "%" : "") + "</span>" : "") + "</span>" +
            (shelf === "latest" ? '<span class="book-summary-meta">' + latestMeta(book) + "</span>" : "") +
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
      (mineItem(book) ? '<p class="mine-detail"><a class="save open-service" href="' + esc(mineHref(mineItem(book))) + '">Open in ' + esc(serviceName(mineItem(book))) + " · " + esc(mineText(mineItem(book))) + "</a></p>" : "") +
      (book.subtitle ? '<p class="sub">' + esc(book.subtitle) + "</p>" : "") +
      (book.because ? '<p class="because">' + esc(book.because) + "</p>" : "") +
      '<p class="about">' + esc(book.about) + "</p>" +
      heardList(book) +
      (book.libbyNote ? '<p class="note">' + esc(book.libbyNote) + "</p>" : "") +
      availabilityNote(book) +
      '<div class="actions">' + actionLinks(book) + saveButton(book) + listeningButton(book) + readingButton(book) + readButton(book) + "</div>" +
      shelfMoveHtml(book) +
      (state.listening[book.id] ? '<label class="progress-row">Progress <input type="range" min="0" max="100" step="1" value="' + (state.progress[book.id] || 0) + '" data-progress="' + esc(book.id) + '" aria-label="Listening progress percent" /> <span data-progress-out>' + (state.progress[book.id] || 0) + "%</span></label>" : "")
    );
  }
  function readingButton(book) {
    var on = !!state.reading[book.id];
    return '<button type="button" class="save listening-btn" data-reading="' + esc(book.id) + '" aria-pressed="' + on + '">' + (on ? "📖 Reading" : "📖 Mark reading") + "</button>";
  }
  function readButton(book) {
    var on = !!state.read[book.id];
    return '<button type="button" class="save listening-btn" data-read="' + esc(book.id) + '" aria-pressed="' + on + '">' + (on ? "✓ Read" : "✓ Mark read") + "</button>";
  }
  function shelfMoveHtml(book) {
    if (!onShelf(book.id)) return "";
    var opts = "";
    (state.shelf.rows || []).forEach(function (row) {
      row.segments.forEach(function (seg) {
        opts += '<option value="' + esc(seg.id) + '">' + esc(row.label + " › " + seg.label) + "</option>";
      });
    });
    return '<div class="move-row"><label>Move to <select data-move-target>' + opts + '</select></label>' +
      '<button type="button" class="save" data-move-book="' + esc(book.id) + '">Move</button>' +
      '<button type="button" class="save" data-remove-shelf>Remove from shelf</button></div>';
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
          (shelf === "latest" ? '<p class="latest-line">' + latestMeta(book) + "</p>" : "") +
          (mineItem(book) ? '<p class="mine-detail"><a class="save open-service" href="' + esc(mineHref(mineItem(book))) + '">Open in ' + esc(serviceName(mineItem(book))) + " · " + esc(mineText(mineItem(book))) + "</a></p>" : "") +
          (book.because ? '<p class="because">' + esc(book.because) + "</p>" : "") +
          '<p class="about">' + esc(book.about) + "</p>" +
          heardList(book) +
          (book.libbyNote ? '<p class="note">' + esc(book.libbyNote) + "</p>" : "") +
          availabilityNote(book) +
        "</div>" +
        '<div class="actions">' + actionLinks(book) + saveButton(book) + listeningButton(book) + readingButton(book) + readButton(book) + "</div>" +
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
    var out = "";
    var libby = book.libby || {};
    if (libby.audiobook) {
      var st = availState(libby.audiobook);
      out += '<a href="' + esc(libbyTitle(libby.audiobook)) + '" class="logo-chip avail-' + st + '" data-avail-id="' + esc(libby.audiobook) + '" aria-label="Listen to ' + esc(book.title) + ' audiobook in Libby' + availSuffix(st) + '">' + logoChip("libby") + "</a>";
    }
    out += hooplaLink(book);
    out += spotifyLink(book);
    return out;
  }
  function spotifyLink(book) {
    var url = spotifyUrl(book);
    if (!url) return "";
    return '<a href="' + esc(url) + '" class="logo-chip spotify avail-yes" target="_blank" rel="noopener" aria-label="Listen to ' + esc(book.title) + ' audiobook on Spotify">' + logoChip("spotify") + "</a>";
  }
  function availabilityNote(book) {
    var bits = [];
    bits.push("Libby " + (book.libby && book.libby.audiobook ? "✓" : "—"));
    bits.push("Hoopla " + (book.hoopla && book.hoopla.audiobook ? "✓" : "not verified"));
    bits.push("Spotify " + (spotifyUrl(book) ? "✓" : "not verified"));
    return '<p class="note avail-note">' + esc(bits.join(" · ")) + (hasAudio(book) ? "" : " — no verified audiobook yet, so no bubble.") + "</p>";
  }

  function availBar() {
    var when = avail.checkedAt && avail.library === libraryCode()
      ? "checked " + new Date(avail.checkedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
      : availChecking ? "checking…" : availFailed ? "couldn't check from here" : "not checked yet";
    return '<div class="avail-bar"><span class="dot dot-yes"></span>Libby now <span class="dot dot-no"></span>hold wait <span class="dot dot-unknown"></span>unknown · ' + esc(when) +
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

  function hooplaTitleId(book) {
    var h = book.hoopla || {};
    var m = String(h.audiobook || "").match(/^(\d+)$/);
    return m ? m[1] : "";
  }
  function hooplaLink(book) {
    var id = hooplaTitleId(book);
    if (!id) return "";
    // /title/* is a universal-link path in hoopladigital.com's AASA, so a
    // plain tap opens the Hoopla app. /search is not, so no search bubble.
    return '<a href="https://www.hoopladigital.com/title/' + encodeURIComponent(id) + '" class="logo-chip hoopla avail-unknown" target="_blank" rel="noopener" aria-label="Open ' + esc(book.title) + ' in the Hoopla app">' + logoChip("hoopla") + "</a>";
  }
  function libraryPanel() {
    var code = libraryCode();
    var named = code === catalog.libraryDefault ? catalog.libraryName : code;
    return (
      '<details class="library"><summary>Libby card: ' + esc(named) + "</summary>" +
      "<p>Bubbles show only verified audiobooks: Libby (green = borrow now, red = hold wait), Hoopla (opens the book in the Hoopla app), Spotify. No bubble = not verified on that service. Books with none sit in Audiobook not available. <a class=\"my-hoopla\" href=\"https://www.hoopladigital.com/my/hoopla\" target=\"_blank\" rel=\"noopener\">My Hoopla</a> opens your shelf in the app. Libby links open the Free Library of Philadelphia; paste another library short code, like freelibrary, to change card.</p>" +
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
