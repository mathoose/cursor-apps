(function () {
  "use strict";

  var KEY = "left-reckoning-v1";
  var MODES = [
    { id: "next", label: "Up next" },
    { id: "show", label: "Shows" },
    { id: "sunday", label: "Sunday" },
    { id: "reading", label: "Readings" },
    { id: "post", label: "Postgame" }
  ];
  var KIND = { show: "Show", sunday: "Sunday", reading: "Reading", post: "Postgame" };

  var episodes = [];
  var state = { done: {}, current: "", filter: "next", q: "", limit: 40 };

  function loadState() {
    try {
      var parsed = JSON.parse(localStorage.getItem(KEY) || "");
      if (!parsed || typeof parsed !== "object") return;
      if (parsed.done && typeof parsed.done === "object") state.done = parsed.done;
      if (typeof parsed.current === "string") state.current = parsed.current;
    } catch (e) {}
  }

  function persist() {
    var done = {};
    Object.keys(state.done).forEach(function (id) {
      if (state.done[id]) done[id] = true;
    });
    localStorage.setItem(KEY, JSON.stringify({
      version: 1,
      done: done,
      current: state.current || ""
    }));
  }

  function nextEpisode() {
    for (var i = 0; i < episodes.length; i++) {
      if (!state.done[episodes[i].id]) return episodes[i];
    }
    return null;
  }

  function matches(ep) {
    var q = state.q.trim().toLowerCase();
    if (q) return ep.title.toLowerCase().indexOf(q) !== -1;
    if (state.filter === "show" || state.filter === "sunday" || state.filter === "reading" || state.filter === "post") {
      return ep.kind === state.filter;
    }
    if (state.filter.indexOf("y-") === 0) return String(ep.year) === state.filter.slice(2);
    return true;
  }

  function visibleList() {
    var list = episodes.filter(matches);
    if (state.filter === "next" && !state.q.trim()) {
      var start = 0;
      for (; start < list.length; start++) {
        if (!state.done[list[start].id]) break;
      }
      if (start >= list.length) start = Math.max(0, list.length - 1);
      else start = Math.max(0, start - 1);
      list = list.slice(start);
    }
    return list;
  }

  function lengthLabel(min) {
    var n = Number(min) || 0;
    if (n < 60) return n + "m";
    var h = Math.floor(n / 60);
    var m = n % 60;
    return m ? h + "h " + m + "m" : h + "h";
  }

  function watchUrl(id) {
    return "https://www.youtube.com/watch?v=" + encodeURIComponent(id);
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function checkSvg(on) {
    if (on) {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#f3d7a1" stroke="#1e3144"/><path d="M8 12.5l2.5 2.5L16.5 9" stroke="#1e3144"/></svg>';
    }
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="12" cy="12" r="9"/></svg>';
  }

  function renderChips() {
    var modes = document.getElementById("modes");
    var years = document.getElementById("years");
    modes.replaceChildren();
    years.replaceChildren();
    MODES.forEach(function (mode) {
      var btn = el("button", "", mode.label);
      btn.type = "button";
      btn.setAttribute("aria-pressed", state.filter === mode.id ? "true" : "false");
      btn.addEventListener("click", function () {
        state.filter = mode.id;
        state.limit = 40;
        render();
      });
      modes.appendChild(btn);
    });
    var seen = {};
    episodes.forEach(function (ep) { if (ep.year) seen[ep.year] = true; });
    Object.keys(seen).sort().forEach(function (year) {
      var btn = el("button", "", year);
      btn.type = "button";
      btn.setAttribute("aria-pressed", state.filter === "y-" + year ? "true" : "false");
      btn.addEventListener("click", function () {
        state.filter = "y-" + year;
        state.limit = 40;
        render();
      });
      years.appendChild(btn);
    });
  }

  function render() {
    var main = document.getElementById("main");
    var play = document.getElementById("play-next");
    var upcoming = nextEpisode();
    var watched = episodes.filter(function (ep) { return state.done[ep.id]; }).length;
    play.disabled = !upcoming;
    play.textContent = upcoming ? "Play next" : "Caught up";

    var list = visibleList();
    var shown = list.slice(0, state.limit);
    main.replaceChildren();

    if (!state.q.trim() && (state.filter === "next" || state.filter.indexOf("y-") === 0)) {
      main.appendChild(el("p", "blurb",
        "Oldest first. Live shows, the Sunday episodes posted on YouTube, book readings, and the short postgames they unlocked. The regular Sunday show and the full postgame are on Patreon, so they are not here. Jump to the year you left off. Check an episode after you watch it."
      ));
    }

    main.appendChild(el("p", "progress", watched + " watched · " + (episodes.length - watched) + " to go"));

    if (!shown.length) {
      main.appendChild(el("p", "empty", state.q.trim() ? "No episode with that title." : "Nothing in this list."));
    }

    shown.forEach(function (ep) {
      var row = el("article", "ep");
      if (state.done[ep.id]) row.classList.add("is-done");
      if (ep.id === state.current) row.classList.add("is-current");

      var check = el("button", "check");
      check.type = "button";
      check.setAttribute("aria-pressed", state.done[ep.id] ? "true" : "false");
      check.setAttribute("aria-label", (state.done[ep.id] ? "Mark unwatched: " : "Mark watched: ") + ep.title);
      check.innerHTML = checkSvg(!!state.done[ep.id]);
      check.addEventListener("click", function () {
        if (state.done[ep.id]) delete state.done[ep.id];
        else state.done[ep.id] = true;
        state.current = ep.id;
        persist();
        render();
      });

      var link = el("a", "ep-link");
      link.href = watchUrl(ep.id);
      var meta = el("div", "ep-meta");
      meta.appendChild(el("span", "", (KIND[ep.kind] || "Show") + " · " + lengthLabel(ep.min)));
      if (ep.year) meta.appendChild(el("span", "", String(ep.year)));
      link.appendChild(meta);
      link.appendChild(el("p", "ep-title", ep.title));
      link.addEventListener("click", function () {
        state.current = ep.id;
        persist();
      });

      row.appendChild(check);
      row.appendChild(link);
      main.appendChild(row);
    });

    if (shown.length < list.length) {
      var more = el("button", "more", "More episodes");
      more.type = "button";
      more.addEventListener("click", function () {
        state.limit += 40;
        render();
      });
      main.appendChild(more);
    }

    renderChips();
  }

  document.getElementById("play-next").addEventListener("click", function () {
    var ep = nextEpisode();
    if (!ep) return;
    state.current = ep.id;
    persist();
    window.location.href = watchUrl(ep.id);
  });

  document.getElementById("q").addEventListener("input", function (event) {
    state.q = event.target.value;
    state.limit = 40;
    render();
  });

  loadState();
  fetch("episodes.json")
    .then(function (res) { return res.json(); })
    .then(function (data) {
      episodes = (data && data.episodes) || [];
      document.getElementById("loading").remove();
      render();
    })
    .catch(function () {
      document.getElementById("loading").textContent = "The episode list didn’t load.";
    });
})();
