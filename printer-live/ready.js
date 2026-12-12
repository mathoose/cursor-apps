/* Read-only print catalog. Realtime, with a one-minute poll if the channel drops. */
(function () {
  "use strict";

  var URL = "https://ezdurvqypjrnwvnrcjor.supabase.co";
  var ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV6ZHVydnF5cGpybnd2bnJjam9yIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1OTI2MjksImV4cCI6MjExMjE2ODYyOX0.HEJklwnl0R1Ch4Durl98HvCDJF_TTVF14NHlcf0LoBY";
  var POLL_MS = 60000;
  var state = { rows: [], printer: "all", status: "all", showDone: false, started: false, live: false, open: {} };

  var sb = null;
  try {
    if (window.supabase && window.supabase.createClient) {
      sb = window.supabase.createClient(URL, ANON_KEY, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
      });
    }
  } catch (e) {
    sb = null;
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function safeUrl(url) {
    var s = String(url || "").trim();
    return /^https:\/\//i.test(s) ? s : "";
  }
  function printerWord(id) {
    if (id === "p1p") return "P1P";
    if (id === "u1") return "U1";
    if (id === "any") return "either printer";
    return id || "either printer";
  }
  function isSample(row) {
    return String(row && row.notes || "").indexOf("TEST DATA") >= 0;
  }
  function setConn(mode) {
    var el = document.getElementById("ready-conn");
    var label = document.getElementById("ready-conn-label");
    if (!el || !label) return;
    el.setAttribute("data-mode", mode);
    label.textContent = mode === "live" ? "Live" : mode === "offline" ? "Offline" : "Polling";
  }
  function hours(minutes) {
    var h = (Number(minutes) || 0) / 60;
    return (Math.round(h * 10) / 10).toFixed(1) + " h";
  }
  function visible() {
    return state.rows.filter(function (row) {
      if (!state.showDone && (row.status === "done" || row.status === "archived")) return false;
      if (state.printer !== "all" && row.printer !== state.printer) return false;
      if (state.status !== "all" && row.status !== state.status) return false;
      return true;
    });
  }
  function slicePair(row) {
    var iso = safeUrl(row.preview_iso_url);
    var top = safeUrl(row.preview_top_url);
    function one(url, label) {
      if (!url) return '<div class="slice slice-empty"><span>' + esc(label) + "</span></div>";
      return '<button type="button" class="slice" data-full="' + esc(url) + '" data-alt="' + esc(label) + '" aria-label="' + esc(label) + '"><img src="' + esc(url) + '" alt=""></button>';
    }
    return '<div class="slice-previews">' + one(iso, "Iso slice") + one(top, "Top slice") + "</div>";
  }
  function copyLine(row) {
    return "Print " + (row.title || "part") + " (" + (row.file_name || "file") + ") on the " + printerWord(row.printer);
  }
  function paint() {
    var summary = document.getElementById("ready-summary");
    var list = document.getElementById("ready-list");
    if (!summary || !list) return;
    var readyRows = state.rows.filter(function (row) {
      return row.status === "ready" && (state.printer === "all" || row.printer === state.printer);
    });
    var counts = { p1p: 0, u1: 0, any: 0 };
    var minutes = 0;
    readyRows.forEach(function (row) {
      counts[row.printer] = (counts[row.printer] || 0) + 1;
      minutes += Number(row.est_minutes) || 0;
    });
    summary.innerHTML =
      '<span class="stat">P1P ready ' + (counts.p1p || 0) + "</span>" +
      '<span class="stat">U1 ready ' + (counts.u1 || 0) + "</span>" +
      '<span class="stat">Any ' + (counts.any || 0) + "</span>" +
      '<span class="stat">' + esc(hours(minutes)) + " ready</span>";
    var rows = visible();
    if (!rows.length) {
      list.innerHTML = '<p class="empty">Nothing in this view.</p>';
      return;
    }
    var groups = {};
    var order = [];
    rows.forEach(function (row) {
      var key = row.project || "Ungrouped";
      if (!groups[key]) {
        groups[key] = [];
        order.push(key);
      }
      groups[key].push(row);
    });
    order.sort();
    list.innerHTML = order.map(function (project) {
      var cards = groups[project].map(function (row) {
        var grams = row.filament_g == null || row.filament_g === "" ? "" : " · " + row.filament_g + " g";
        var mins = row.est_minutes == null ? "" : row.est_minutes + " min";
        var sample = isSample(row) ? '<span class="sample">sample</span>' : "";
        return (
          '<article class="ready-card" data-id="' + esc(row.id) + '" data-status="' + esc(row.status || "") + '" data-printer="' + esc(row.printer || "") + '">' +
          slicePair(row) +
          '<div class="ready-copy"><h3>' + esc(row.title || row.file_name || "Untitled") + "</h3>" +
          '<p class="meta">' + sample +
          '<span class="badge" data-status="' + esc(row.status || "") + '">' + esc(row.status || "—") + "</span>" +
          '<span class="badge">' + esc(printerWord(row.printer)) + "</span></p>" +
          '<p class="meta">' + esc(mins) + esc(grams) + (row.filament ? " · " + esc(row.filament) : "") + "</p>" +
          '<div class="row-actions"><button type="button" data-copy="' + esc(copyLine(row)) + '">Copy print request</button></div></div></article>'
        );
      }).join("");
      var open = !!state.open[project];
      var readyN = groups[project].filter(function (r) { return r.status === "ready"; }).length;
      return '<section class="project-block' + (open ? " open" : "") + '">' +
        '<button type="button" class="project-head" data-project="' + esc(project) + '" aria-expanded="' + open + '">' +
        '<span class="project-name">' + esc(project) + '</span>' +
        '<span class="project-meta">' + groups[project].length + " parts" + (readyN ? " · " + readyN + " ready" : "") + '</span>' +
        '<span class="project-chev" aria-hidden="true">' + (open ? "▾" : "▸") + "</span></button>" +
        (open ? '<div class="project-body">' + cards + "</div>" : "") + "</section>";
    }).join("");
  }
  function upsert(row) {
    if (!row || row.id == null) return;
    var found = false;
    state.rows = state.rows.map(function (item) {
      if (String(item.id) === String(row.id)) {
        found = true;
        return row;
      }
      return item;
    });
    if (!found) state.rows.push(row);
    state.rows.sort(function (a, b) { return Number(a.id) - Number(b.id); });
    paint();
  }
  function load() {
    if (!sb) {
      setConn("offline");
      paint();
      return Promise.resolve();
    }
    return sb.from("print_catalog").select("*").order("id").then(function (res) {
      if (res.error) throw res.error;
      state.rows = res.data || [];
      if (!state.live) setConn("polling");
      paint();
    }).catch(function () {
      setConn("offline");
      paint();
    });
  }
  function subscribe() {
    if (!sb || state.started) return;
    state.started = true;
    sb.channel("print-catalog")
      .on("postgres_changes", { event: "*", schema: "public", table: "print_catalog" }, function (payload) {
        if (!payload || payload.eventType === "DELETE") {
          if (payload && payload.old && payload.old.id != null) {
            state.rows = state.rows.filter(function (row) { return String(row.id) !== String(payload.old.id); });
            paint();
          }
          return;
        }
        upsert(payload.new);
      })
      .subscribe(function (status) {
        if (status === "SUBSCRIBED") {
          state.live = true;
          setConn("live");
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          state.live = false;
          setConn("polling");
        }
      });
    setInterval(load, POLL_MS);
  }
  function norm(s) {
    return String(s || "").toLowerCase()
      .replace(/\.(gcode\.3mf|gcode|3mf|stl)$/g, "")
      .replace(/[_\-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }
  function matchDrawer(label, fileName) {
    var a = norm(label);
    var b = norm(fileName);
    var rows = state.rows.filter(function (row) { return String(row.project || "").toLowerCase() === "drawer"; });
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var title = norm(row.title);
      var file = norm(row.file_name);
      if (a && title === a) return row;
      if (b && (file === b || (b.length >= 6 && file.indexOf(b) >= 0) || (file.length >= 6 && b.indexOf(file) >= 0))) return row;
      if (a && a.length >= 6 && title.indexOf(a) >= 0) return row;
    }
    return null;
  }
  function copyText(text) {
    window.__copied = text;
    var done = function () { toast("Copied"); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallback(text); done(); });
    } else fallback(text), done();
  }
  function fallback(text) {
    var area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    try { document.execCommand("copy"); } catch (e) { /* ignore */ }
    area.remove();
  }
  function toast(text) {
    var el = document.getElementById("copy-toast");
    if (!el) {
      el = document.createElement("p");
      el.id = "copy-toast";
      el.className = "toast";
      el.setAttribute("role", "status");
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { el.hidden = true; }, 1600);
  }

  document.getElementById("ready-printers").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-printer]");
    if (!btn) return;
    state.printer = btn.getAttribute("data-printer");
    document.querySelectorAll("#ready-printers button").forEach(function (el) {
      el.setAttribute("aria-pressed", el === btn ? "true" : "false");
    });
    paint();
  });
  document.getElementById("ready-status").addEventListener("click", function (e) {
    var done = e.target.closest("#ready-done");
    if (done) {
      state.showDone = !state.showDone;
      done.setAttribute("aria-pressed", state.showDone ? "true" : "false");
      done.textContent = state.showDone ? "Hide done" : "Show done";
      paint();
      return;
    }
    var btn = e.target.closest("[data-status]");
    if (!btn) return;
    state.status = btn.getAttribute("data-status");
    document.querySelectorAll("#ready-status [data-status]").forEach(function (el) {
      el.setAttribute("aria-pressed", el === btn ? "true" : "false");
    });
    paint();
  });
  document.getElementById("ready-list").addEventListener("click", function (e) {
    var head = e.target.closest("[data-project]");
    if (head) {
      var key = head.getAttribute("data-project");
      state.open[key] = !state.open[key];
      paint();
      return;
    }
    var copy = e.target.closest("[data-copy]");
    if (copy) {
      copyText(copy.getAttribute("data-copy"));
      return;
    }
    var shot = e.target.closest("[data-full]");
    if (!shot) return;
    var box = document.getElementById("lightbox");
    var img = document.getElementById("lightbox-img");
    if (!box || !img) return;
    img.src = shot.getAttribute("data-full");
    img.alt = shot.getAttribute("data-alt") || "Slice preview";
    if (typeof box.showModal === "function" && !box.open) box.showModal();
  });

  window.PrinterReady = {
    show: function () { paint(); },
    rows: function () { return state.rows.slice(); },
    matchDrawer: matchDrawer,
    reload: load
  };
  setConn("polling");
  subscribe();
  load();
})();
