(function () {
  "use strict";

  var L = window.FootyLogic;
  var CACHE_KEY = "footy-fixtures-cache-v1";
  var PREFS_KEY = "footy-fixtures-v1";
  var SOFT_MS = 3 * 60 * 1000;
  var LIVE_POLL_MS = 15 * 1000;
  var QUIET_REFRESH_MS = 10 * 60 * 1000;

  var state = {
    matches: [],
    tables: {
      pl: { season: "", rows: [] },
      ucl: { season: "", rows: [] },
    },
    savedAt: 0,
    favoriteId: null,
    comp: "all",
    team: "all",
    view: "fixtures",
    loading: false,
    stale: false,
    error: "",
    live: false,
    storageNote: "",
    chipShown: null,
  };

  var refreshing = false;
  var outlet = document.getElementById("outlet");
  var statusLine = document.getElementById("statusLine");
  var banner = document.getElementById("banner");
  var chips = document.getElementById("chips");
  var sheet = document.getElementById("sheet");
  var refreshBtn = document.getElementById("refreshBtn");

  function storageGet(key) {
    try { return localStorage.getItem(key); } catch (err) { return null; }
  }

  function storageSet(key, value) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch (err) {
      return false;
    }
  }

  function emptyTable() {
    return { season: "", rows: [] };
  }

  function normalizeTables(raw) {
    var tables = { pl: emptyTable(), ucl: emptyTable() };
    ["pl", "ucl"].forEach(function (comp) {
      var value = raw && raw[comp];
      if (!value) return;
      if (Array.isArray(value)) {
        tables[comp] = { season: "", rows: value };
        return;
      }
      tables[comp] = {
        season: value.season || "",
        rows: Array.isArray(value.rows) ? value.rows : [],
      };
    });
    return tables;
  }

  function loadCache() {
    var raw = storageGet(CACHE_KEY);
    if (!raw) return;
    try {
      var parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.matches)) return;
      state.matches = parsed.matches;
      state.tables = normalizeTables(parsed.tables);
      state.savedAt = parsed.savedAt || 0;
    } catch (err) { /* keep the empty state */ }
  }

  function saveCache() {
    storageSet(CACHE_KEY, JSON.stringify({
      savedAt: state.savedAt,
      matches: state.matches,
      tables: state.tables,
    }));
  }

  function loadPrefs() {
    var prefs = L.parsePrefs(storageGet(PREFS_KEY));
    state.favoriteId = prefs.favoriteId;
    state.team = prefs.favoriteId || "all";
  }

  function savePrefs() {
    var ok = storageSet(PREFS_KEY, JSON.stringify(L.prefsPayload(state.favoriteId)));
    state.storageNote = ok ? "" : "Favorites stay on this phone in normal Safari, not Private.";
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function fetchJson(url) {
    var controller = typeof AbortController === "function" ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, 12000) : null;
    return fetch(url, {
      cache: "no-store",
      signal: controller ? controller.signal : undefined,
    }).then(function (response) {
      if (!response.ok) throw new Error("HTTP " + response.status);
      return response.json();
    }).finally(function () {
      if (timer) clearTimeout(timer);
    });
  }

  var flashes = {};

  function noteScoreChanges(prev, next) {
    var now = Date.now();
    L.changedScores(prev, next).forEach(function (key) {
      flashes[key] = now;
    });
  }

  function scoreIsFlashing(match, which) {
    var at = flashes[match.id + ":" + which];
    return typeof at === "number" && Date.now() - at < 1500;
  }

  function setStatus() {
    var failed = !!(state.stale || (state.error && state.savedAt));
    var text = L.updatedLabel(state.savedAt, Date.now(), {
      loading: state.loading && !state.matches.length,
      refreshing: state.loading && !!state.matches.length && !state.live,
      failed: failed,
      live: state.live && !failed,
    });
    statusLine.textContent = text;
    statusLine.classList.toggle("is-stale", failed);
    statusLine.classList.toggle("is-live", !!(state.live && !failed));
    refreshBtn.classList.toggle("is-busy", state.loading);
    refreshBtn.setAttribute("aria-busy", state.loading ? "true" : "false");
  }

  function setBanner() {
    banner.textContent = "";
    var message = state.error || state.storageNote;
    if (!message) {
      banner.hidden = true;
      return;
    }
    banner.hidden = false;
    banner.appendChild(document.createTextNode(message));
    if (state.error) {
      var retry = el("button", "text-btn", "Retry");
      retry.type = "button";
      retry.addEventListener("click", function () { refreshAll(); });
      banner.appendChild(retry);
    }
  }

  function teamName(id) {
    var found = "";
    state.matches.some(function (match) {
      if (match.home.id === id) { found = match.home.name; return true; }
      if (match.away.id === id) { found = match.away.name; return true; }
      return false;
    });
    if (found) return found;
    ["pl", "ucl"].some(function (comp) {
      return (state.tables[comp].rows || []).some(function (row) {
        if (row.id === id) { found = row.name; return true; }
        return false;
      });
    });
    if (found) return found;
    var big = L.BIG6.filter(function (team) { return team.id === id; })[0];
    return big ? big.name : "Club";
  }

  function teamProfile(id) {
    var profile = { id: id, name: teamName(id), full: teamName(id), abbr: "", logo: "", color: "" };
    state.matches.some(function (match) {
      var side = match.home.id === id ? match.home : (match.away.id === id ? match.away : null);
      if (!side) return false;
      profile = {
        id: id,
        name: side.name,
        full: side.full || side.name,
        abbr: side.abbr,
        logo: side.logo,
        color: side.color,
      };
      return true;
    });
    if (profile.logo) return profile;
    ["pl", "ucl"].some(function (comp) {
      return (state.tables[comp].rows || []).some(function (row) {
        if (row.id !== id) return false;
        profile.name = row.name;
        profile.full = row.full || row.name;
        profile.abbr = row.abbr || profile.abbr;
        profile.logo = profile.logo || row.logo;
        return true;
      });
    });
    return profile;
  }

  function standingBits(id) {
    var bits = [];
    ["pl", "ucl"].forEach(function (comp) {
      var row = (state.tables[comp].rows || []).filter(function (item) { return item.id === id; })[0];
      if (!row) return;
      bits.push(L.COMPS[comp].short + "\u00a0" + L.ordinal(row.rank) + "\u00a0·\u00a0" + row.points + "\u00a0pts");
    });
    return bits.join(" · ");
  }

  function bindViews() {
    document.getElementById("viewSwitch").addEventListener("click", function (event) {
      var button = event.target.closest("button[data-view]");
      if (!button) return;
      state.view = button.getAttribute("data-view");
      render();
    });
    document.getElementById("compSwitch").addEventListener("click", function (event) {
      var button = event.target.closest("button[data-comp]");
      if (!button) return;
      state.comp = button.getAttribute("data-comp");
      render();
      window.scrollTo(0, 0);
    });
    refreshBtn.addEventListener("click", function () { refreshAll(); });
    document.getElementById("sheetClose").addEventListener("click", closeSheet);
    document.getElementById("favBtn").addEventListener("click", function () {
      var id = sheet.getAttribute("data-team");
      if (!id) return;
      toggleFavorite(id);
      fillSheet(id);
    });
    sheet.addEventListener("click", function (event) {
      if (event.target === sheet) closeSheet();
    });
  }

  function syncSwitches() {
    document.querySelectorAll("#viewSwitch button").forEach(function (button) {
      var on = button.getAttribute("data-view") === state.view;
      button.classList.toggle("on", on);
      button.setAttribute("aria-selected", on ? "true" : "false");
    });
    document.querySelectorAll("#compSwitch button").forEach(function (button) {
      var on = button.getAttribute("data-comp") === state.comp;
      button.classList.toggle("on", on);
      button.setAttribute("aria-checked", on ? "true" : "false");
    });
    chips.hidden = false;
  }

  function revealChip(container, node) {
    var left = node.offsetLeft - (container.clientWidth - node.offsetWidth) / 2;
    container.scrollLeft = Math.max(0, left);
  }

  function renderChips() {
    var scroll = chips.scrollLeft;
    var previous = state.chipShown;
    chips.textContent = "";
    var defs = [{ id: "all", label: "All clubs" }, { id: "big6", label: "Big 6" }];
    if (state.favoriteId && !L.isBig6(state.favoriteId)) {
      defs.push({ id: state.favoriteId, label: "★ " + teamName(state.favoriteId) });
    }
    L.BIG6.forEach(function (team) {
      var label = team.name;
      if (team.id === state.favoriteId) label = "★ " + label;
      defs.push({ id: team.id, label: label });
    });
    var selected = null;
    defs.forEach(function (def) {
      var button = el("button", "chip", def.label);
      button.type = "button";
      var on = state.team === def.id;
      button.classList.toggle("on", on);
      button.setAttribute("aria-pressed", on ? "true" : "false");
      button.addEventListener("click", function () {
        state.team = def.id;
        state.chipShown = null;
        render();
      });
      chips.appendChild(button);
      if (on) selected = button;
    });
    if (previous === state.team) chips.scrollLeft = scroll;
    else if (selected) revealChip(chips, selected);
    state.chipShown = state.team;
  }

  function crest(side) {
    if (side.logo) {
      var img = document.createElement("img");
      img.className = "crest";
      img.alt = "";
      img.src = side.logo;
      img.addEventListener("error", function () {
        img.replaceWith(fallbackCrest(side));
      });
      return img;
    }
    return fallbackCrest(side);
  }

  function fallbackCrest(side) {
    var node = el("span", "crest-fallback", (side.abbr || side.name || "?").slice(0, 3));
    if (side.color) node.style.background = side.color;
    return node;
  }

  function formCells(letters) {
    var wrap = el("span", "form");
    if (!letters.length) {
      wrap.appendChild(el("span", "form-empty", "—"));
      wrap.setAttribute("aria-label", "No recent games yet");
      return wrap;
    }
    wrap.setAttribute("aria-label", "Last 5, oldest to latest, " + letters.join(" "));
    letters.forEach(function (letter) {
      wrap.appendChild(el("span", "form-cell is-" + letter.toLowerCase(), letter));
    });
    return wrap;
  }

  function teamButton(side) {
    var button = el("button", "team-btn");
    button.type = "button";
    button.appendChild(crest(side));
    button.appendChild(el("span", "team-name", side.name));
    if (side.id === state.favoriteId) button.appendChild(el("span", "star", "★"));
    button.setAttribute("aria-label", side.full || side.name);
    button.addEventListener("click", function () { openTeam(side.id); });
    return button;
  }

  function matchCard(match) {
    var card = el("article", "match");
    if (L.big6Count(match) > 0) card.classList.add("is-big6");
    if (L.isClash(match)) card.classList.add("is-clash");
    if (match.home.id === state.favoriteId || match.away.id === state.favoriteId) card.classList.add("is-fav");

    var title = el("h3", "sr");
    title.textContent = match.home.name + " vs " + match.away.name;
    card.appendChild(title);

    var meta = el("div", "match-meta");
    meta.appendChild(el("span", "kick", match.timeValid ? L.formatTime(match.kickoff) : "Time TBD"));
    if (match.state === "in") meta.appendChild(el("span", "live-pill", match.label || "Live"));
    else if (match.state === "post" || match.voided) meta.appendChild(el("span", match.voided ? "void-pill" : "ft", match.label || "FT"));
    if (state.comp === "all") meta.appendChild(el("span", "comp-pill", L.COMPS[match.comp].short));
    if (L.isClash(match)) meta.appendChild(el("span", "clash-pill", "Big 6 clash"));
    card.appendChild(meta);

    ["home", "away"].forEach(function (which) {
      var side = match[which];
      var row = el("div", "side");
      row.appendChild(teamButton(side));
      var score = el("span", "score", side.score == null ? "" : String(side.score));
      if (scoreIsFlashing(match, which)) score.classList.add("is-flash");
      row.appendChild(score);
      row.appendChild(formCells(L.formFor(state.matches, side.id, match.comp)));
      card.appendChild(row);
    });
    return card;
  }

  function renderFixtures() {
    var selected = L.selectMatches(state.matches, {
      now: Date.now(),
      comp: state.comp,
      team: state.team,
    });
    if (!selected.length) {
      var empty = el("p", "empty");
      if (state.loading && !state.matches.length) {
        empty.textContent = "Loading the latest fixtures…";
      } else if (!state.matches.length) {
        empty.textContent = "Fixtures will show here once they load.";
      } else if (state.team === "big6") {
        empty.textContent = "No Big 6 matches in this stretch.";
      } else if (state.team !== "all") {
        empty.textContent = "No recent or upcoming matches for this club.";
      } else {
        empty.textContent = "No matches in this stretch.";
      }
      outlet.appendChild(empty);
      return;
    }
    L.groupByDay(selected).forEach(function (group) {
      var label = L.dayHeading(group.key, Date.now());
      var heading = el("h2", "day", label);
      if (label === "Today") heading.id = "day-today";
      outlet.appendChild(heading);
      group.matches.forEach(function (match) {
        outlet.appendChild(matchCard(match));
      });
    });
  }

  function renderTableBlock(comp) {
    var tableState = state.tables[comp] || emptyTable();
    var section = el("section", "table-block");
    var heading = L.COMPS[comp].label;
    if (tableState.season) heading += " · " + tableState.season;
    section.appendChild(el("h2", "table-title", heading));
    if (!tableState.rows.length) {
      section.appendChild(el("p", "empty", state.loading ? "Loading the table…" : "Standings aren’t available right now."));
      return section;
    }
    var table = document.createElement("table");
    table.className = "standings";
    var head = document.createElement("thead");
    var headRow = document.createElement("tr");
    ["#", "Club", "P", "GD", "Pts"].forEach(function (label, index) {
      headRow.appendChild(el("th", index === 1 ? "" : "num", label));
    });
    head.appendChild(headRow);
    table.appendChild(head);
    var body = document.createElement("tbody");
    var lastNote = null;
    tableState.rows.forEach(function (row) {
      if (row.note && row.note !== lastNote) {
        var zone = document.createElement("tr");
        zone.className = "zone";
        var zoneCell = document.createElement("td");
        zoneCell.colSpan = 5;
        zoneCell.textContent = row.note;
        if (row.noteColor) zoneCell.style.boxShadow = "inset 3px 0 0 " + row.noteColor;
        zone.appendChild(zoneCell);
        body.appendChild(zone);
        lastNote = row.note;
      } else if (!row.note) {
        lastNote = "";
      }
      var tr = document.createElement("tr");
      tr.id = "club-" + comp + "-" + row.id;
      if (L.isBig6(row.id)) tr.classList.add("is-big6");
      if (row.id === state.favoriteId) tr.classList.add("is-fav");
      tr.appendChild(el("td", "num", String(row.rank || "")));
      var club = document.createElement("td");
      var button = el("button", "team-link", row.name);
      button.type = "button";
      button.addEventListener("click", function () { openTeam(row.id); });
      club.appendChild(button);
      if (L.isBig6(row.id)) club.appendChild(el("span", "mini-tag", "Big 6"));
      if (row.id === state.favoriteId) club.appendChild(el("span", "star", "★"));
      tr.appendChild(club);
      tr.appendChild(el("td", "num", row.played || ""));
      tr.appendChild(el("td", "num", row.gd || ""));
      tr.appendChild(el("td", "num pts", row.points || ""));
      body.appendChild(tr);
    });
    table.appendChild(body);
    section.appendChild(table);
    return section;
  }

  function renderTable(scrollToTeam) {
    var comps = state.comp === "all" ? ["pl", "ucl"] : [state.comp];
    comps.forEach(function (comp) {
      outlet.appendChild(renderTableBlock(comp));
    });
    if (scrollToTeam && state.team && state.team !== "all" && state.team !== "big6") {
      var targetComp = state.comp === "ucl" ? "ucl" : "pl";
      var target = document.getElementById("club-" + targetComp + "-" + state.team);
      if (target) target.scrollIntoView({ block: "center" });
    }
  }

  function render() {
    var y = window.scrollY;
    var teamChanged = state.chipShown !== state.team;
    syncSwitches();
    setStatus();
    setBanner();
    renderChips();
    outlet.textContent = "";
    if (state.view === "table") renderTable(teamChanged);
    else renderFixtures();
    placeList(teamChanged, y);
    if (document.querySelector(".score.is-flash")) {
      setTimeout(function () {
        document.querySelectorAll(".score.is-flash").forEach(function (node) {
          node.classList.remove("is-flash");
        });
      }, 1400);
    }
  }

  function placeList(teamChanged, savedY) {
    var key = state.view + "|" + state.comp + "|" + state.team;
    if (state.placedKey === key) {
      if (!teamChanged) window.scrollTo(0, savedY);
      return;
    }
    var today = document.getElementById("day-today");
    var wantToday = state.view === "fixtures" && (state.team === "all" || state.team === "big6");
    if (wantToday) {
      if (!today) {
        if (state.matches.length) {
          window.scrollTo(0, 0);
          state.placedKey = key;
        }
        return;
      }
      var header = document.querySelector(".top");
      var offset = header ? header.offsetHeight : 0;
      var top = today.getBoundingClientRect().top + window.scrollY - offset - 4;
      window.scrollTo(0, Math.max(0, top));
      state.placedKey = key;
      return;
    }
    if (state.view === "fixtures") window.scrollTo(0, 0);
    state.placedKey = key;
  }

  function resultLine(item) {
    var row = el("li", "result-line");
    row.appendChild(el("span", "form-cell is-" + item.result.toLowerCase(), item.result));
    row.appendChild(el("span", "result-score", item.score));
    row.appendChild(el("span", "result-opp", item.place + " " + item.opponent));
    row.appendChild(el("span", "result-when", L.dayHeading(L.dayKey(item.kickoff), Date.now())));
    return row;
  }

  function fillSheet(id) {
    var profile = teamProfile(id);
    sheet.setAttribute("data-team", id);
    var logo = document.getElementById("sheetLogo");
    logo.alt = "";
    if (profile.logo) {
      logo.hidden = false;
      logo.src = profile.logo;
    } else {
      logo.hidden = true;
      logo.removeAttribute("src");
    }
    document.getElementById("sheetName").textContent = profile.full || profile.name;
    var meta = [];
    if (L.isBig6(id)) meta.push("Big 6");
    var standings = standingBits(id);
    if (standings) meta.push(standings);
    document.getElementById("sheetMeta").textContent = meta.join(" · ") || "Premier League & Champions League";
    var fav = document.getElementById("favBtn");
    var isFav = state.favoriteId === id;
    fav.textContent = isFav ? "★ Favorited" : "☆ Star as favorite";
    fav.setAttribute("aria-pressed", isFav ? "true" : "false");

    var results = document.getElementById("sheetResults");
    results.textContent = "";
    ["pl", "ucl"].forEach(function (comp) {
      var rows = L.recentResults(state.matches, id, comp);
      if (!rows.length) return;
      var block = el("section", "sheet-block");
      block.appendChild(el("h3", "sheet-label", L.COMPS[comp].label + " · last 5"));
      block.appendChild(formCells(rows.map(function (row) { return row.result; })));
      var list = document.createElement("ol");
      list.className = "result-list";
      rows.forEach(function (row) { list.appendChild(resultLine(row)); });
      block.appendChild(list);
      results.appendChild(block);
    });
    if (!results.childNodes.length) {
      results.appendChild(el("p", "empty", "No finished games in the loaded window yet."));
    }

    var next = document.getElementById("sheetNext");
    next.textContent = "";
    var upcoming = L.upcomingFor(state.matches, id, Date.now(), 4);
    if (!upcoming.length) {
      next.appendChild(el("li", "empty", "Nothing upcoming in the loaded window."));
      return;
    }
    upcoming.forEach(function (match) {
      var home = match.home.id === id;
      var opp = home ? match.away.name : match.home.name;
      var item = el("li", "next-line");
      var when = L.dayHeading(L.dayKey(match.kickoff), Date.now());
      var time = match.timeValid ? L.formatTime(match.kickoff) : "Time TBD";
      item.textContent = when + " · " + time + " · " + (home ? "vs " : "at ") + opp + " · " + L.COMPS[match.comp].short;
      if (match.state === "in") item.textContent = "Live " + (match.label || "") + " · " + item.textContent;
      next.appendChild(item);
    });
  }

  function openTeam(id) {
    fillSheet(id);
    if (typeof sheet.showModal === "function") {
      if (!sheet.open) sheet.showModal();
    }
  }

  function closeSheet() {
    if (sheet.open && typeof sheet.close === "function") sheet.close();
  }

  function toggleFavorite(id) {
    if (state.favoriteId === id) {
      state.favoriteId = null;
      if (state.team === id) state.team = "all";
    } else {
      state.favoriteId = id;
      state.team = id;
    }
    state.chipShown = null;
    savePrefs();
    render();
  }

  function refreshAll() {
    if (refreshing) return;
    refreshing = true;
    state.loading = true;
    state.error = "";
    setStatus();
    var now = new Date();
    var jobs = [];
    ["pl", "ucl"].forEach(function (comp) {
      L.monthsFor(comp, now).forEach(function (month) {
        jobs.push(fetchJson(L.scoreboardUrl(comp, month)).then(function (data) {
          return { key: comp + ":" + month, matches: L.extractEvents(data, comp) };
        }).catch(function () { return null; }));
      });
      jobs.push(fetchJson(L.standingsUrl(comp)).then(function (data) {
        return { comp: comp, table: L.extractStandings(data, comp) };
      }).catch(function () { return { comp: comp, table: null }; }));
    });
    Promise.all(jobs).then(function (results) {
      var updates = [];
      var missed = false;
      results.forEach(function (result) {
        if (!result) { missed = true; return; }
        if (result.key) updates.push(result);
        else if (result.table && result.table.rows && result.table.rows.length) {
          state.tables[result.comp] = result.table;
        }
      });
      if (!updates.length) {
        state.stale = !!state.matches.length;
        state.error = state.matches.length ? "" : "Couldn’t load fixtures. Check your connection and try again.";
      } else {
        var previous = state.matches;
        state.matches = L.applyMonthUpdates(previous, updates);
        noteScoreChanges(previous, state.matches);
        state.savedAt = Date.now();
        state.stale = missed;
        state.error = "";
        state.live = L.needsLivePoll(state.matches, Date.now());
        saveCache();
      }
    }).catch(function () {
      state.stale = !!state.matches.length;
      state.error = state.matches.length ? "" : "Couldn’t load fixtures. Check your connection and try again.";
    }).finally(function () {
      state.loading = false;
      refreshing = false;
      render();
      if (sheet.open) {
        var openId = sheet.getAttribute("data-team");
        if (openId) fillSheet(openId);
      }
    });
  }

  function refreshLive() {
    if (refreshing) return;
    var targets = L.livePollTargets(state.matches, Date.now());
    if (!targets.length) {
      state.live = false;
      return;
    }
    refreshing = true;
    state.live = true;
    setStatus();
    Promise.all(targets.map(function (target) {
      return fetchJson(L.scoreboardUrl(target.comp, target.dates)).then(function (data) {
        return L.extractEvents(data, target.comp);
      }).catch(function () { return null; });
    })).then(function (lists) {
      var incoming = [];
      var failed = false;
      lists.forEach(function (list) {
        if (!list) { failed = true; return; }
        incoming = incoming.concat(list);
      });
      if (incoming.length) {
        var previousLive = state.matches;
        state.matches = L.overlayMatches(previousLive, incoming);
        noteScoreChanges(previousLive, state.matches);
        state.savedAt = Date.now();
        state.stale = failed;
        saveCache();
      } else if (failed) {
        state.stale = true;
      }
      state.live = L.needsLivePoll(state.matches, Date.now());
    }).finally(function () {
      refreshing = false;
      render();
    });
  }

  function tick() {
    if (document.visibilityState === "hidden") return;
    if (L.needsLivePoll(state.matches, Date.now())) refreshLive();
    else if (state.savedAt && Date.now() - state.savedAt > QUIET_REFRESH_MS) refreshAll();
  }

  loadPrefs();
  loadCache();
  bindViews();
  state.live = L.needsLivePoll(state.matches, Date.now());
  var shouldRefresh = !state.matches.length || !state.savedAt || Date.now() - state.savedAt > SOFT_MS || state.live;
  if (shouldRefresh) state.loading = true;
  render();
  if (shouldRefresh) refreshAll();
  setInterval(tick, LIVE_POLL_MS);
  setInterval(setStatus, 1000);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") tick();
  });
})();
