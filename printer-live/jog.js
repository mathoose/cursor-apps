/* P1P Manual Jog + Live Frame (v49).
   Phone queues a row in public.p1p_jog_commands; the Mac bridge runs it and
   writes snapshot_url. This file never talks to the printer directly. */
(function (root) {
  "use strict";

  var STEPS = [1, 5, 10, 25];
  var DEFAULT_STEP = 5;
  var SPEEDS = [
    { id: "slow", label: "Slow 600", feed: 600 },
    { id: "normal", label: "Normal 1200", feed: 1200 }
  ];
  var DEFAULT_FEED = 600;
  var POLL_MS = 400;
  var TIMEOUT_MS = 20000;
  var PRELOAD_MS = 4000;
  var TERMINAL = { done: 1, failed: 1, rejected: 1 };
  var PHOTO_ACTIONS = { move: 1, home_xy: 1, home_all: 1, snapshot: 1 };
  var LOCK_STATES = { running: 1, prepare: 1, printing: 1 };

  function clampStep(n) {
    n = Number(n);
    return STEPS.indexOf(n) >= 0 ? n : DEFAULT_STEP;
  }

  function clampFeed(n) {
    n = Number(n);
    if (n === 1200) return 1200;
    return DEFAULT_FEED;
  }

  function clampAxis(n) {
    n = Number(n);
    if (!isFinite(n)) return 0;
    if (n > 50) return 50;
    if (n < -50) return -50;
    return n;
  }

  function isLockedState(state) {
    var st = String(state || "").toLowerCase().replace(/_/g, "");
    return !!LOCK_STATES[st];
  }

  function isTerminal(status) {
    return !!TERMINAL[String(status || "").toLowerCase()];
  }

  function wantsPhotoRefresh(action) {
    return !!PHOTO_ACTIONS[String(action || "").toLowerCase()];
  }

  function clampPrinter(id) {
    return String(id || "").toLowerCase() === "u1" ? "u1" : "p1p";
  }

  function cacheBust(url, stamp) {
    var s = String(url || "").trim();
    if (!/^https:\/\//i.test(s)) return "";
    var t = stamp == null ? Date.now() : stamp;
    try {
      var parsed = new URL(s);
      parsed.searchParams.delete("t");
      parsed.searchParams.delete("v");
      parsed.searchParams.set("t", String(t));
      return parsed.toString();
    } catch (e) {
      var clean = s.replace(/([?&])(t|v)=[^&]*/g, "$1").replace(/[?&]$/, "").replace(/\?&/, "?");
      return clean + (clean.indexOf("?") >= 0 ? "&" : "?") + "t=" + encodeURIComponent(String(t));
    }
  }

  function moveDelta(dir, step) {
    step = clampStep(step);
    var out = { dx: 0, dy: 0, dz: 0 };
    if (dir === "x-") out.dx = -step;
    else if (dir === "x+") out.dx = step;
    else if (dir === "y+") out.dy = step;
    else if (dir === "y-") out.dy = -step;
    else if (dir === "z+") out.dz = step;
    else if (dir === "z-") out.dz = -step;
    return out;
  }

  function commandPayload(action, opts) {
    opts = opts || {};
    var payload = {
      printer: clampPrinter(opts.printer),
      action: action,
      dx: 0,
      dy: 0,
      dz: 0,
      feedrate: clampFeed(opts.feedrate),
      status: "queued"
    };
    if (action === "move") {
      payload.dx = clampAxis(opts.dx);
      payload.dy = clampAxis(opts.dy);
      payload.dz = clampAxis(opts.dz);
    }
    return payload;
  }

  function lastThree(rows) {
    if (!Array.isArray(rows)) return [];
    return rows.filter(function (r) { return r && typeof r === "object"; }).slice(0, 3);
  }

  function commandLine(row) {
    if (!row || typeof row !== "object") return "";
    var action = String(row.action || "");
    var bits = [action];
    if (action === "move") {
      if (Number(row.dx)) bits.push((Number(row.dx) > 0 ? "+" : "") + Number(row.dx) + "X");
      if (Number(row.dy)) bits.push((Number(row.dy) > 0 ? "+" : "") + Number(row.dy) + "Y");
      if (Number(row.dz)) bits.push((Number(row.dz) > 0 ? "+" : "") + Number(row.dz) + "Z");
    }
    bits.push(String(row.status || ""));
    if (row.message) bits.push(String(row.message));
    return bits.filter(Boolean).join(" · ");
  }

  var Logic = {
    STEPS: STEPS,
    DEFAULT_STEP: DEFAULT_STEP,
    SPEEDS: SPEEDS,
    DEFAULT_FEED: DEFAULT_FEED,
    POLL_MS: POLL_MS,
    TIMEOUT_MS: TIMEOUT_MS,
    clampStep: clampStep,
    clampFeed: clampFeed,
    clampAxis: clampAxis,
    clampPrinter: clampPrinter,
    isLockedState: isLockedState,
    isTerminal: isTerminal,
    wantsPhotoRefresh: wantsPhotoRefresh,
    cacheBust: cacheBust,
    moveDelta: moveDelta,
    commandPayload: commandPayload,
    lastThree: lastThree,
    commandLine: commandLine
  };

  if (typeof module === "object" && module.exports) module.exports = Logic;
  if (!root || !root.document) return;

  var SB_URL = "https://ezdurvqypjrnwvnrcjor.supabase.co";
  var ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV6ZHVydnF5cGpybnd2bnJjam9yIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1OTI2MjksImV4cCI6MjExMjE2ODYyOX0.HEJklwnl0R1Ch4Durl98HvCDJF_TTVF14NHlcf0LoBY";

  var dialog = root.document.getElementById("p1p-jog");
  var body = root.document.getElementById("p1p-jog-body");
  if (!dialog || !body) return;

  var sb = null;
  try {
    if (root.supabase && root.supabase.createClient) {
      sb = root.supabase.createClient(SB_URL, ANON_KEY, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
      });
    }
  } catch (e) { sb = null; }

  var ui = {
    open: false,
    step: DEFAULT_STEP,
    feed: DEFAULT_FEED,
    busy: false,
    pollToken: 0,
    latest: null,
    frameUrl: "",
    frameAt: "",
    frameFrom: "latest",
    refreshingPhoto: false,
    status: "Ready",
    recent: [],
    liveTimer: 0
  };

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function stamp(iso) {
    if (!iso) return "—";
    try {
      if (root.PrinterFormat && root.PrinterFormat.stampET) return root.PrinterFormat.stampET(iso);
    } catch (e) { /* fall through */ }
    var t = Date.parse(iso);
    if (!isFinite(t)) return "—";
    return new Date(t).toLocaleString();
  }

  function locked() {
    return isLockedState(ui.latest && ui.latest.state);
  }

  function setStatus(text) {
    ui.status = String(text || "");
    var el = body.querySelector("[data-jog-status]");
    if (el) el.textContent = ui.status;
  }

  function applyLocks() {
    var lockMoves = locked() || ui.busy;
    body.querySelectorAll("[data-jog-move]").forEach(function (btn) {
      btn.disabled = lockMoves;
    });
    body.querySelectorAll("[data-jog-refresh]").forEach(function (btn) {
      btn.disabled = ui.busy;
    });
    var stop = body.querySelector("[data-jog-stop]");
    if (stop) stop.disabled = false;
    var banner = body.querySelector("[data-jog-lock]");
    if (banner) banner.hidden = !locked();
    dialog.setAttribute("data-locked", locked() ? "1" : "0");
    dialog.setAttribute("data-busy", ui.busy ? "1" : "0");
  }

  function paintRefreshing() {
    var el = body.querySelector("[data-jog-refreshing]");
    if (el) el.hidden = !ui.refreshingPhoto;
    var fig = body.querySelector(".jog-frame");
    if (fig) fig.setAttribute("data-refreshing", ui.refreshingPhoto ? "1" : "0");
  }

  function paintFrame() {
    var img = body.querySelector("[data-jog-frame]");
    var empty = body.querySelector("[data-jog-empty]");
    var when = body.querySelector("[data-jog-when]");
    if (when) when.textContent = ui.frameAt ? ("Captured " + stamp(ui.frameAt)) : "No capture time yet";
    paintRefreshing();
    if (!img) return;
    if (ui.frameUrl) {
      img.hidden = false;
      if (img.getAttribute("src") !== ui.frameUrl) img.src = ui.frameUrl;
      if (empty) empty.hidden = true;
    } else {
      img.hidden = true;
      img.removeAttribute("src");
      if (empty) empty.hidden = false;
    }
  }

  function paintRecent() {
    var list = body.querySelector("[data-jog-recent]");
    if (!list) return;
    var rows = lastThree(ui.recent);
    if (!rows.length) {
      list.innerHTML = "<li>No jog commands yet</li>";
      return;
    }
    list.innerHTML = rows.map(function (row) {
      return "<li>" + esc(commandLine(row)) + "</li>";
    }).join("");
  }

  function paint() {
    try {
      paintInner();
    } catch (e) {
      if (root.__printerBootErrors) root.__printerBootErrors.push(String(e && e.message || e));
      body.innerHTML = '<p class="jog-fail">Jog panel failed to draw — tap Close, then Reload.</p>';
    }
  }

  function paintInner() {
    var stepBtns = STEPS.map(function (n) {
      return '<button type="button" data-jog-step="' + n + '" aria-pressed="' + (ui.step === n ? "true" : "false") + '">' + n + " mm</button>";
    }).join("");
    var speedBtns = SPEEDS.map(function (s) {
      return '<button type="button" data-jog-feed="' + s.feed + '" aria-pressed="' + (ui.feed === s.feed ? "true" : "false") + '">' + esc(s.label) + "</button>";
    }).join("");
    body.innerHTML =
      '<figure class="jog-frame">' +
        '<img data-jog-frame alt="P1P live camera frame" hidden />' +
        '<div class="jog-empty" data-jog-empty>No P1P camera frame yet</div>' +
        '<div class="jog-refreshing" data-jog-refreshing hidden>Refreshing photo…</div>' +
      "</figure>" +
      '<div class="jog-meta">' +
        '<p data-jog-when>No capture time yet</p>' +
        '<button type="button" data-jog-refresh>Refresh</button>' +
      "</div>" +
      '<p class="jog-lock" data-jog-lock hidden>P1P is printing — manual jog locked</p>' +
      '<div class="jog-pad" role="group" aria-label="P1P X Y jog">' +
        '<span></span>' +
        '<button type="button" data-jog-move data-dir="y+">+Y Back</button>' +
        "<span></span>" +
        '<button type="button" data-jog-move data-dir="x-">−X Left</button>' +
        '<div class="jog-home" data-jog-center>XY</div>' +
        '<button type="button" data-jog-move data-dir="x+">+X Right</button>' +
        "<span></span>" +
        '<button type="button" data-jog-move data-dir="y-">−Y Front</button>' +
        "<span></span>" +
      "</div>" +
      '<div class="jog-z" role="group" aria-label="P1P bed Z jog">' +
        '<button type="button" data-jog-move data-dir="z+">Bed Down (+Z)</button>' +
        '<button type="button" data-jog-move data-dir="z-">Bed Up (−Z)</button>' +
      "</div>" +
      '<div class="jog-seg" role="group" aria-label="Step size">' + stepBtns + "</div>" +
      '<div class="jog-seg" role="group" aria-label="Jog speed">' + speedBtns + "</div>" +
      '<div class="jog-util" role="group" aria-label="Home, stop, refresh">' +
        '<button type="button" data-jog-move data-act="home_xy">Home XY</button>' +
        '<button type="button" data-jog-move data-act="home_all">Home All</button>' +
        '<button type="button" class="jog-stop" data-jog-stop>Stop</button>' +
        '<button type="button" data-jog-refresh>Refresh</button>' +
      "</div>" +
      '<p class="jog-status" data-jog-status role="status" aria-live="polite"></p>' +
      '<ul class="jog-recent" data-jog-recent></ul>';
    setStatus(ui.status);
    paintFrame();
    paintRecent();
    applyLocks();
  }

  function showDialog() {
    if (typeof dialog.showModal === "function" && !dialog.open) dialog.showModal();
    else dialog.setAttribute("open", "");
  }

  function hideDialog() {
    if (typeof dialog.close === "function" && dialog.open) dialog.close();
    else dialog.removeAttribute("open");
  }

  function useLatestFrame(row) {
    if (!row) return;
    var url = cacheBust(row.image_url, row.image_at || row.updated_at || Date.now());
    if (!url) return;
    if (ui.frameFrom === "snapshot" && ui.frameUrl) return;
    ui.frameUrl = url;
    ui.frameAt = row.image_at || row.updated_at || "";
    ui.frameFrom = "latest";
  }

  function useSnapshot(url, at) {
    var busted = cacheBust(url, Date.now());
    if (!busted) return "";
    ui.frameUrl = busted;
    ui.frameAt = at || new Date().toISOString();
    ui.frameFrom = "snapshot";
    return busted;
  }

  function syncMainCard(url, at) {
    try {
      if (root.PrinterLive && typeof root.PrinterLive.applyLivePhoto === "function") {
        root.PrinterLive.applyLivePhoto("p1p", url, at);
      }
    } catch (e) { /* card sync is optional if the HUD failed to boot */ }
  }

  function preloadFrame(url, done) {
    var finished = false;
    function once() {
      if (finished) return;
      finished = true;
      done();
    }
    try {
      var img = new root.Image();
      img.onload = once;
      img.onerror = once;
      img.src = url;
      root.setTimeout(once, PRELOAD_MS);
    } catch (e) {
      once();
    }
  }

  function applyFreshSnapshot(row) {
    var liveAt = new Date().toISOString();
    var busted = cacheBust(row.snapshot_url, Date.now());
    ui.refreshingPhoto = true;
    setStatus("Refreshing photo…");
    paintRefreshing();
    if (busted) {
      var img = body.querySelector("[data-jog-frame]");
      if (img) {
        img.hidden = false;
        img.src = busted;
      }
    }
    preloadFrame(busted || row.snapshot_url, function () {
      ui.refreshingPhoto = false;
      ui.busy = false;
      if (row.snapshot_url) {
        useSnapshot(row.snapshot_url, liveAt);
        syncMainCard(row.snapshot_url, liveAt);
      }
      paintFrame();
      applyLocks();
      var line = commandLine(row);
      setStatus(line || String(row.status || "done"));
      loadLatest();
      loadRecent();
    });
  }

  function loadLatest() {
    if (!sb) return Promise.resolve();
    return sb.from("printer_latest").select("printer,state,image_url,image_at,updated_at").eq("printer", "p1p").maybeSingle()
      .then(function (res) {
        if (res.error || !res.data || typeof res.data !== "object") return;
        ui.latest = res.data;
        useLatestFrame(res.data);
        if (ui.open) {
          paintFrame();
          applyLocks();
        }
      })
      .catch(function () { /* keep last known frame */ });
  }

  function loadRecent() {
    if (!sb) return Promise.resolve();
    return sb.from("p1p_jog_commands").select("id,created_at,printer,action,dx,dy,dz,feedrate,status,message,snapshot_url,updated_at")
      .eq("printer", "p1p")
      .order("created_at", { ascending: false }).limit(3)
      .then(function (res) {
        ui.recent = lastThree(res && res.data);
        if (ui.open) paintRecent();
      })
      .catch(function () { ui.recent = []; });
  }

  function remember(row) {
    if (!row || typeof row !== "object") return;
    var next = [row].concat(ui.recent.filter(function (item) { return item && item.id !== row.id; }));
    ui.recent = lastThree(next);
    paintRecent();
  }

  function finishCommand(row, timedOut) {
    if (timedOut) {
      ui.busy = false;
      ui.refreshingPhoto = false;
      applyLocks();
      paintRefreshing();
      setStatus("Mac bridge offline / timed out");
      return;
    }
    if (!row) {
      ui.busy = false;
      ui.refreshingPhoto = false;
      applyLocks();
      paintRefreshing();
      setStatus("Jog command missing after poll");
      return;
    }
    remember(row);
    var done = String(row.status || "").toLowerCase() === "done";
    if (done && wantsPhotoRefresh(row.action) && row.snapshot_url) {
      applyFreshSnapshot(row);
      return;
    }
    ui.busy = false;
    ui.refreshingPhoto = false;
    applyLocks();
    paintRefreshing();
    if (row.snapshot_url) {
      var at = new Date().toISOString();
      useSnapshot(row.snapshot_url, at);
      syncMainCard(row.snapshot_url, at);
    }
    paintFrame();
    var line = commandLine(row);
    setStatus(line || String(row.status || "done"));
    loadLatest();
    loadRecent();
  }

  function pollCommand(id, token) {
    var started = Date.now();
    function tick() {
      if (token !== ui.pollToken) return;
      if (!sb) {
        finishCommand(null, true);
        return;
      }
      sb.from("p1p_jog_commands").select("id,created_at,printer,action,dx,dy,dz,feedrate,status,message,snapshot_url,updated_at")
        .eq("id", id).maybeSingle()
        .then(function (res) {
          if (token !== ui.pollToken) return;
          var row = res && res.data && typeof res.data === "object" ? res.data : null;
          if (row) {
            remember(row);
            setStatus(commandLine(row) || String(row.status || "queued"));
            if (isTerminal(row.status)) {
              var done = String(row.status).toLowerCase() === "done";
              if (done && wantsPhotoRefresh(row.action) && !row.snapshot_url && Date.now() - started < TIMEOUT_MS) {
                setStatus("Refreshing photo…");
                root.setTimeout(tick, POLL_MS);
                return;
              }
              finishCommand(row, false);
              return;
            }
          }
          if (Date.now() - started >= TIMEOUT_MS) {
            finishCommand(row, true);
            return;
          }
          root.setTimeout(tick, POLL_MS);
        })
        .catch(function () {
          if (token !== ui.pollToken) return;
          if (Date.now() - started >= TIMEOUT_MS) {
            finishCommand(null, true);
            return;
          }
          root.setTimeout(tick, POLL_MS);
        });
    }
    tick();
  }

  function send(action, extra) {
    extra = extra || {};
    if (action !== "stop" && ui.busy) return;
    if ((action === "move" || action === "home_xy" || action === "home_all") && locked()) {
      setStatus("P1P is printing — manual jog locked");
      applyLocks();
      return;
    }
    if (!sb) {
      setStatus("Can't reach the jog queue");
      return;
    }
    var payload = commandPayload(action, {
      printer: "p1p",
      dx: extra.dx, dy: extra.dy, dz: extra.dz, feedrate: ui.feed
    });
    ui.busy = true;
    ui.pollToken += 1;
    var token = ui.pollToken;
    applyLocks();
    setStatus("Queued " + action + "…");
    sb.from("p1p_jog_commands").insert(payload).select("id,created_at,printer,action,dx,dy,dz,feedrate,status,message,snapshot_url,updated_at").single()
      .then(function (res) {
        if (token !== ui.pollToken && action !== "stop") return;
        if (res.error || !res.data || !res.data.id) {
          ui.busy = false;
          applyLocks();
          setStatus((res.error && res.error.message) || "Jog insert failed");
          return;
        }
        remember(res.data);
        pollCommand(res.data.id, token);
      })
      .catch(function (err) {
        if (token !== ui.pollToken && action !== "stop") return;
        ui.busy = false;
        applyLocks();
        setStatus(String(err && err.message || "Jog insert failed"));
      });
  }

  function onBodyClick(e) {
    var stepBtn = e.target.closest("[data-jog-step]");
    if (stepBtn) {
      ui.step = clampStep(stepBtn.getAttribute("data-jog-step"));
      body.querySelectorAll("[data-jog-step]").forEach(function (btn) {
        btn.setAttribute("aria-pressed", Number(btn.getAttribute("data-jog-step")) === ui.step ? "true" : "false");
      });
      return;
    }
    var feedBtn = e.target.closest("[data-jog-feed]");
    if (feedBtn) {
      ui.feed = clampFeed(feedBtn.getAttribute("data-jog-feed"));
      body.querySelectorAll("[data-jog-feed]").forEach(function (btn) {
        btn.setAttribute("aria-pressed", Number(btn.getAttribute("data-jog-feed")) === ui.feed ? "true" : "false");
      });
      return;
    }
    if (e.target.closest("[data-jog-refresh]")) {
      send("snapshot");
      return;
    }
    if (e.target.closest("[data-jog-stop]")) {
      send("stop");
      return;
    }
    var move = e.target.closest("[data-jog-move]");
    if (!move || move.disabled) return;
    var act = move.getAttribute("data-act");
    if (act === "home_xy" || act === "home_all") {
      send(act);
      return;
    }
    var dir = move.getAttribute("data-dir");
    var delta = moveDelta(dir, ui.step);
    send("move", delta);
  }

  function open() {
    ui.open = true;
    ui.frameFrom = ui.frameFrom === "snapshot" ? "snapshot" : "latest";
    paint();
    showDialog();
    loadLatest();
    loadRecent();
    if (ui.liveTimer) root.clearInterval(ui.liveTimer);
    ui.liveTimer = root.setInterval(function () {
      if (!ui.open) return;
      loadLatest();
    }, 4000);
  }

  function close() {
    ui.open = false;
    if (ui.liveTimer) {
      root.clearInterval(ui.liveTimer);
      ui.liveTimer = 0;
    }
    hideDialog();
  }

  body.addEventListener("click", onBodyClick);
  var closeBtn = root.document.getElementById("p1p-jog-close");
  if (closeBtn) closeBtn.addEventListener("click", close);
  dialog.addEventListener("click", function (e) {
    if (e.target === dialog) close();
  });
  dialog.addEventListener("cancel", function (e) {
    e.preventDefault();
    close();
  });
  dialog.addEventListener("close", function () { ui.open = false; });

  root.document.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-p1p-jog]");
    if (!btn) return;
    e.preventDefault();
    open();
  });

  root.addEventListener("printer-latest", function (ev) {
    var row = ev && ev.detail;
    if (!row || row.printer !== "p1p") return;
    ui.latest = row;
    if (ui.frameFrom !== "snapshot") useLatestFrame(row);
    if (ui.open) {
      paintFrame();
      applyLocks();
    }
  });

  root.PrinterJog = {
    open: open,
    close: close,
    logic: Logic
  };
})(typeof window !== "undefined" ? window : (typeof global !== "undefined" ? global : null));
