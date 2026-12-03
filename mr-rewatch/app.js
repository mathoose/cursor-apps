(function () {
  "use strict";

  var KEY = "mr-rewatch-v1";
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var MODES = [
    { id: "next", label: "Up next" },
    { id: "shows", label: "Shows" },
    { id: "post", label: "Postgame" },
    { id: "extra", label: "Extras" }
  ];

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

  function series() {
    return episodes.filter(function (ep) { return ep.kind !== "extra"; });
  }

  function nextEpisode() {
    var list = series();
    for (var i = 0; i < list.length; i++) {
      if (!state.done[list[i].id]) return list[i];
    }
    return null;
  }

  function matches(ep) {
    var q = state.q.trim().toLowerCase();
    if (q) return ep.title.toLowerCase().indexOf(q) !== -1;
    var filter = state.filter;
    if (filter === "shows" && ep.kind !== "show") return false;
    if (filter === "post" && ep.kind !== "post") return false;
    if (filter === "extra" && ep.kind !== "extra") return false;
    if (filter.indexOf("y-") === 0) {
      if (ep.kind === "extra") return false;
      if (String(ep.year) !== filter.slice(2)) return false;
    } else if (ep.kind === "extra") {
      return false;
    }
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

  function dateLabel(ep) {
    if (ep.date && ep.date.length >= 10) {
      var month = Number(ep.date.slice(5, 7));
      var day = Number(ep.date.slice(8, 10));
      if (month >= 1 && month <= 12) return MONTHS[month - 1] + " " + day;
    }
    return ep.year ? String(ep.year) : "";
  }

  function lengthLabel(min) {
    var n = Number(min) || 0;
    if (n < 60) return n + "m";
    var h = Math.floor(n / 60);
    var m = n % 60;
    return m ? h + "h " + m + "m" : h + "h";
  }

  function kindLabel(kind) {
    if (kind === "post") return "Postgame";
    if (kind === "extra") return "Extra";
    return "Show";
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
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#f3d27a" stroke="#6e1b22"/><path d="M8 12.5l2.5 2.5L16.5 9" stroke="#6e1b22"/></svg>';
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
    episodes.forEach(function (ep) {
      if (ep.kind === "extra" || !ep.year) return;
      seen[ep.year] = true;
    });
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
    var watched = series().filter(function (ep) { return state.done[ep.id]; }).length;
    var total = series().length;
    play.disabled = !upcoming;
    play.textContent = upcoming ? "Play next" : "Caught up";

    var list = visibleList();
    var shown = list.slice(0, state.limit);
    main.replaceChildren();

    if (!state.q.trim() && (state.filter === "next" || state.filter.indexOf("y-") === 0)) {
      main.appendChild(el("p", "blurb",
        "Oldest first. A day is the full show, then the postgame when they posted that separately. Separate postgames are steady from July 2025. Before that, the fun half is usually inside the livestream. There is no Sunday show on the channel, and Patreon-only book readings are not on YouTube. One reading Sam posted is under Extras. Jump to the year you left off. Check an episode after you watch it."
      ));
    }

    main.appendChild(el("p", "progress", watched + " watched · " + (total - watched) + " to go"));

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
      meta.appendChild(el("span", "", kindLabel(ep.kind) + " · " + lengthLabel(ep.min)));
      var when = dateLabel(ep);
      if (when) meta.appendChild(el("span", "", when));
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
