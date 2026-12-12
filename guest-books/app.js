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
  ];
  var OTHER = { graeber: true, gramsci: true, parenti: true };
  var OTHER_ORDER = ["graeber", "gramsci", "parenti"];
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  var catalog = null;
  var state = loadState();
  var shelf = "all";
  var openId = "";

  var main = document.getElementById("main");
  var chips = document.getElementById("chips");
  var search = document.getElementById("q");
  var tagline = document.getElementById("tagline");
  var viewToggle = document.getElementById("view-toggle");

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
    state.compact = btn.getAttribute("data-view") === "many";
    openId = "";
    persist();
    syncViewToggle();
    render();
    window.scrollTo(0, 0);
  });

  main.addEventListener("click", function (event) {
    if (event.target.closest(".row-actions a")) return;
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
      return;
    }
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
      render();
    }
  });

  fetch("books.json")
    .then(function (res) {
      if (!res.ok) throw new Error("catalog");
      return res.json();
    })
    .then(function (data) {
      catalog = data;
      render();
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
      };
    } catch (e) {
      return { version: 1, saved: {}, library: "", compact: true };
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
    }));
  }

  function syncViewToggle() {
    document.body.classList.toggle("is-many", state.compact !== false);
    Array.prototype.forEach.call(viewToggle.querySelectorAll("button"), function (btn) {
      var on = (btn.getAttribute("data-view") === "many") === (state.compact !== false);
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

    var html = "";
    var intro = !q && !state.compact && catalog.intros && catalog.intros[shelf];
    if (intro) html += '<p class="blurb">' + esc(intro) + "</p>";
    if (!books.length) {
      html += '<p class="empty">' + (q ? "Nothing matches that search." : "Nothing on this shelf yet.") + "</p>";
    } else if (q) {
      html += books.slice().sort(byTitle).map(card).join("");
    } else if (shelf === "all") {
      html += showSection("majority-report", "Majority Report");
      html += showSection("democracy-now", "Democracy Now");
      html += otherSection(true);
      html += recommendedSection(true);
    } else if (shelf === "other") {
      html += otherSection(false);
    } else if (shelf === "recommended") {
      html += books.slice().sort(byOrder).map(card).join("");
    } else if (shelf === "majority-report" || shelf === "democracy-now") {
      html += books.slice().sort(byShelfDate).map(card).join("");
    } else {
      html += books.slice().sort(byTitle).map(card).join("");
    }

    html += libraryPanel();
    main.innerHTML = html;
    Array.prototype.forEach.call(main.querySelectorAll("img.cover"), function (img) {
      img.addEventListener("error", function () {
        var bookEl = img.closest(".book");
        var title = bookEl.querySelector("h3");
        var fallback = document.createElement("div");
        fallback.className = "cover-fallback";
        fallback.textContent = title ? title.textContent : (bookEl.getAttribute("data-title") || "Book");
        img.replaceWith(fallback);
      });
    });
  }

  function booksOn(id) {
    return catalog.books.filter(function (book) {
      return book.shelves.indexOf(id) !== -1;
    });
  }

  function showSection(id, title) {
    var list = booksOn(id).sort(function (a, b) {
      return dateOn(b, id).localeCompare(dateOn(a, id));
    });
    if (!list.length) return "";
    return '<section class="section"><h2>' + esc(title) + "</h2>" + list.map(card).join("") + "</section>";
  }

  function otherSection(heading) {
    var html = '<section class="section">';
    if (heading) html += "<h2>Other</h2>";
    OTHER_ORDER.forEach(function (id) {
      var list = booksOn(id).sort(byOrder);
      if (!list.length) return;
      html += authorBlock(id) + list.map(card).join("");
    });
    html += "</section>";
    return html;
  }

  function recommendedSection(heading) {
    var list = booksOn("recommended").sort(byOrder);
    if (!list.length) return "";
    return '<section class="section">' + (heading ? "<h2>Recommended</h2>" : "") + list.map(card).join("") + "</section>";
  }

  function authorBlock(id) {
    var person = catalog.authors[id];
    if (!person) return "";
    if (state.compact) return '<h2 class="author-line">' + esc(person.name) + "</h2>";
    return '<div class="author-card"><h2>' + esc(person.name) + '</h2><p class="years">' + esc(person.years) + '</p><p>' + esc(person.about) + "</p></div>";
  }

  function card(book) {
    if (state.compact) return compactCard(book);
    return fullCard(book);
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
            '<span class="book-summary-author">' + esc(book.author) + "</span>" +
            '<span class="row-actions">' + actionLinks(book) + '<button type="button" class="fav" data-save="' + esc(book.id) + '" aria-pressed="' + !!state.saved[book.id] + '" aria-label="Favorite ' + esc(book.title) + '">' + (state.saved[book.id] ? "★" : "☆") + "</button></span>" +
          "</span>" +
          '<span class="book-summary-end">' +
            (state.saved[book.id] ? '<span class="saved-mark">Saved</span>' : "") +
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
      (!hasLibby(book) ? '<p class="note">Not in the Free Library Libby catalog yet. The buttons still open a search.</p>' : "") +
      '<div class="actions">' + actionLinks(book) + saveButton(book) + "</div>"
    );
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
          (!hasLibby(book) ? '<p class="note">Not in the Free Library Libby catalog yet. The buttons still open a search.</p>' : "") +
        "</div>" +
        '<div class="actions">' + actionLinks(book) + saveButton(book) + "</div>" +
      "</article>"
    );
  }

  function actionLinks(book) {
    var libby = book.libby || {};
    var parts = [];
    if (libby.audiobook) {
      parts.push(link(libbyTitle(libby.audiobook), "Libby listen", "Listen to " + book.title + " in Libby"));
    }
    if (libby.ebook) {
      parts.push(link(libbyTitle(libby.ebook), "Libby read", "Read " + book.title + " in Libby"));
    }
    if (!libby.audiobook && !libby.ebook) {
      parts.push(link(libbySearch(book), "Libby", "Search Libby for " + book.title));
    }
    parts.push('<a href="' + esc(hooplaSearch(book)) + '" data-hoopla="' + esc(hooplaQuery(book)) + '" class="hoopla" aria-label="Search Hoopla app for ' + esc(book.title) + '">Hoopla</a>');
    return parts.join("");
  }

  function link(href, label, aria, extra) {
    return '<a href="' + esc(href) + '" aria-label="' + esc(aria) + '"' + (extra ? ' class="' + extra + '"' : "") + ">" + esc(label) + "</a>";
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
    return "https://www.hoopladigital.com/search?q=" + encodeURIComponent(hooplaQuery(book));
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest("[data-hoopla]");
    if (!a) return;
    e.preventDefault();
    var q = encodeURIComponent(a.getAttribute("data-hoopla"));
    var web = a.href, t = Date.now();
    window.location.href = "hoopla://search?q=" + q;
    setTimeout(function () {
      if (!document.hidden && Date.now() - t < 2500) window.location.href = web;
    }, 1200);
  });

  function libraryPanel() {
    var code = libraryCode();
    var named = code === catalog.libraryDefault ? catalog.libraryName : code;
    return (
      '<details class="library"><summary>Libby card: ' + esc(named) + "</summary>" +
      "<p>These Libby links open the Free Library of Philadelphia. If another card is the one with the book, paste that library’s short code. It is the last word of the Libby page, like freelibrary in libbyapp.com/library/freelibrary.</p>" +
      '<div class="library-row"><input id="library-code" value="' + esc(code) + '" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Libby library code" />' +
      '<button type="button" id="apply-library">Use this card</button></div></details>'
    );
  }

  function hasLibby(book) {
    var libby = book.libby || {};
    return !!(libby.ebook || libby.audiobook);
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
