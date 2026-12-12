(function () {
  "use strict";

  var KEY = "democracy-now-v1";
  var PREMIERE = "1996-02-19";
  var DEFAULT_START = PREMIERE;
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  var todayISO = toISO(new Date());
  var state = load();
  var viewYear = Number(todayISO.slice(0, 4));
  var viewMonth = Number(todayISO.slice(5, 7)) - 1;
  var selected = null;
  var toastTimer = 0;

  var monthSelect = document.getElementById("month-select");
  var yearSelect = document.getElementById("year-select");
  var grid = document.getElementById("grid");
  var monthLabel = document.getElementById("month-label");
  var prevBtn = document.getElementById("prev-month");
  var nextBtn = document.getElementById("next-month");
  var todayBtn = document.getElementById("jump-today");
  var statMonth = document.getElementById("stat-month");
  var statMonthLabel = document.getElementById("stat-month-label");
  var statBacklog = document.getElementById("stat-backlog");
  var statBacklogLabel = document.getElementById("stat-backlog-label");
  var statStreak = document.getElementById("stat-streak");
  var nextUnwatched = document.getElementById("next-unwatched");
  var nextKicker = document.getElementById("next-kicker");
  var nextDate = document.getElementById("next-date");
  var daybar = document.getElementById("daybar");
  var daybarText = document.getElementById("daybar-text");
  var openShow = document.getElementById("open-show");
  var noshowBtn = document.getElementById("toggle-noshow");
  var currentBtn = document.getElementById("toggle-current");
  var listenedBtn = document.getElementById("toggle-listened");
  var currentWrap = document.getElementById("current-time-wrap");
  var currentTime = document.getElementById("current-time");
  var currentMinute = document.getElementById("current-minute");
  var dialog = document.getElementById("tools");
  var startInput = document.getElementById("start-date");
  var startPreview = document.getElementById("start-preview");
  var fromInput = document.getElementById("bulk-from");
  var toInput = document.getElementById("bulk-to");
  var bulkApply = document.getElementById("bulk-apply");
  var fileInput = document.getElementById("import-file");

  var longFmt = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  var barFmt = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  var nextFmt = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  function toISO(d) {
    var y = d.getFullYear();
    var m = d.getMonth() + 1;
    var day = d.getDate();
    return y + "-" + (m < 10 ? "0" : "") + m + "-" + (day < 10 ? "0" : "") + day;
  }

  function parseISO(s) {
    var p = s.split("-");
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }

  function isISO(s) {
    if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    return toISO(parseISO(s)) === s;
  }

  function shiftISO(iso, days) {
    var d = parseISO(iso);
    d.setDate(d.getDate() + days);
    return toISO(d);
  }

  function showURL(iso) {
    var p = iso.split("-");
    return "https://www.democracynow.org/shows/" + Number(p[0]) + "/" + Number(p[1]) + "/" + Number(p[2]);
  }

  function isShowISO(iso) {
    if (!isISO(iso) || iso < PREMIERE) return false;
    var dow = parseISO(iso).getDay();
    return dow >= 1 && dow <= 5;
  }

  function canWatch(iso) {
    return isShowISO(iso) && iso <= todayISO && !state.noShow[iso];
  }

  function eachDate(from, to, fn) {
    if (!isISO(from) || !isISO(to) || from > to) return;
    var d = parseISO(from);
    while (toISO(d) <= to) {
      fn(toISO(d));
      d.setDate(d.getDate() + 1);
    }
  }

  function blank() {
    return { startDate: DEFAULT_START, watched: {}, noShow: {}, current: null };
  }

  function normalize(slice) {
    var out = blank();
    var noShow = {};
    var watched = {};
    var listNo = slice && Array.isArray(slice.noShow) ? slice.noShow : [];
    var listYes = slice && Array.isArray(slice.watched) ? slice.watched : [];
    listNo.forEach(function (iso) {
      if (isShowISO(iso)) noShow[iso] = true;
    });
    listYes.forEach(function (iso) {
      if (!isShowISO(iso) || iso > todayISO || noShow[iso]) return;
      watched[iso] = true;
    });
    var start = slice && isISO(slice.startDate) ? slice.startDate : DEFAULT_START; if (start === "2022-02-24") start = PREMIERE;
    if (start < PREMIERE) start = PREMIERE;
    if (start > todayISO) start = todayISO;
    out.startDate = start;
    out.watched = watched;
    out.noShow = noShow;
    if (slice && slice.current && isShowISO(slice.current.iso) && slice.current.iso <= todayISO && !noShow[slice.current.iso]) {
      out.current = { iso: slice.current.iso, minute: Math.max(0, Math.min(60, Math.round(Number(slice.current.minute) || 0))) };
    }
    return out;
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return blank();
      return normalize(JSON.parse(raw));
    } catch (e) {
      return blank();
    }
  }

  function exportObj() {
    return {
      version: 1,
      app: "democracy-now",
      startDate: state.startDate,
      watched: Object.keys(state.watched).sort(),
      noShow: Object.keys(state.noShow).sort(),
      current: state.current || null,
    };
  }

  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify(exportObj()));
    } catch (e) {
      toast("Could not save on this phone");
    }
  }

  function refreshToday() {
    var next = toISO(new Date());
    if (next === todayISO) return;
    todayISO = next;
    var latest = yearSelect.options.length
      ? Number(yearSelect.options[yearSelect.options.length - 1].value)
      : viewYear;
    if (Number(todayISO.slice(0, 4)) > latest) fillYears();
    state = normalize(exportObj());
    render();
  }

  function backlogCount() {
    var start = state.startDate < PREMIERE ? PREMIERE : state.startDate;
    if (start > todayISO) return 0;
    var n = 0;
    eachDate(start, todayISO, function (iso) {
      if (canWatch(iso) && !state.watched[iso]) n++;
    });
    return n;
  }

  function oldestUnwatched() {
    var start = state.startDate < PREMIERE ? PREMIERE : state.startDate;
    if (start > todayISO) return null;
    var found = null;
    eachDate(start, todayISO, function (iso) {
      if (found) return;
      if (canWatch(iso) && !state.watched[iso]) found = iso;
    });
    return found;
  }

  function streakCount() {
    var d = parseISO(todayISO);
    var n = 0;
    var guard = 0;
    while (guard++ < 20000) {
      var iso = toISO(d);
      if (iso < PREMIERE) break;
      if (!isShowISO(iso) || state.noShow[iso]) {
        d.setDate(d.getDate() - 1);
        continue;
      }
      if (iso === todayISO && !state.watched[iso]) {
        d.setDate(d.getDate() - 1);
        continue;
      }
      if (!state.watched[iso]) break;
      n++;
      d.setDate(d.getDate() - 1);
    }
    return n;
  }

  function watchedInView() {
    var n = 0;
    var dim = new Date(viewYear, viewMonth + 1, 0).getDate();
    for (var day = 1; day <= dim; day++) {
      var iso = toISO(new Date(viewYear, viewMonth, day));
      if (state.watched[iso]) n++;
    }
    return n;
  }

  function startPhrase(iso) {
    var d = parseISO(iso);
    return MONTHS_SHORT[d.getMonth()] + " ’" + String(d.getFullYear()).slice(2);
  }

  function toast(msg) {
    var el = document.getElementById("toast");
    el.textContent = msg;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.textContent = "";
    }, 2800);
  }

  function fillMonths() {
    MONTHS.forEach(function (name, i) {
      var opt = document.createElement("option");
      opt.value = String(i);
      opt.textContent = name;
      monthSelect.appendChild(opt);
    });
  }

  function fillYears() {
    var end = Number(todayISO.slice(0, 4));
    yearSelect.innerHTML = "";
    for (var y = 1996; y <= end; y++) {
      var opt = document.createElement("option");
      opt.value = String(y);
      opt.textContent = String(y);
      yearSelect.appendChild(opt);
    }
  }

  function clampView() {
    if (viewYear < 1996 || (viewYear === 1996 && viewMonth < 1)) {
      viewYear = 1996;
      viewMonth = 1;
    }
    var maxYear = Number(todayISO.slice(0, 4));
    if (viewYear > maxYear || (viewYear === maxYear && viewMonth > 11)) {
      viewYear = maxYear;
      viewMonth = 11;
    }
  }

  function shiftMonth(delta) {
    viewMonth += delta;
    if (viewMonth < 0) {
      viewMonth = 11;
      viewYear--;
    } else if (viewMonth > 11) {
      viewMonth = 0;
      viewYear++;
    }
    clampView();
    render();
  }

  function onMark(iso) {
    selected = iso;
    if (canWatch(iso) || (isShowISO(iso) && iso <= todayISO && state.noShow[iso])) {
      if (state.noShow[iso]) {
        delete state.noShow[iso];
      } else if (state.watched[iso]) {
        delete state.watched[iso];
      } else if (canWatch(iso)) {
        state.watched[iso] = true;
        if (state.current && state.current.iso === iso) state.current = null;
      }
      persist();
    }
    render();
  }

  function toggleNoShow(iso) {
    if (!isShowISO(iso)) return;
    selected = iso;
    if (state.noShow[iso]) delete state.noShow[iso];
    else {
      state.noShow[iso] = true;
      delete state.watched[iso];
      if (state.current && state.current.iso === iso) state.current = null;
    }
    persist();
    render();
  }

  function bindMark(btn) {
    var iso = btn.getAttribute("data-date");
    var timer = 0;
    var held = false;
    btn.addEventListener("pointerdown", function (e) {
      if (e.button && e.button !== 0) return;
      held = false;
      clearTimeout(timer);
      timer = setTimeout(function () {
        held = true;
        toggleNoShow(iso);
      }, 480);
    });
    function clearHold() {
      clearTimeout(timer);
    }
    btn.addEventListener("pointerup", clearHold);
    btn.addEventListener("pointercancel", clearHold);
    btn.addEventListener("pointerleave", clearHold);
    btn.addEventListener("contextmenu", function (e) {
      e.preventDefault();
    });
    btn.addEventListener("click", function () {
      if (held) {
        held = false;
        return;
      }
      onMark(iso);
    });
  }

  function renderGrid() {
    var firstDow = new Date(viewYear, viewMonth, 1).getDay();
    var dim = new Date(viewYear, viewMonth + 1, 0).getDate();
    var weeks = Math.ceil((firstDow + dim) / 7);
    grid.style.gridTemplateRows = "repeat(" + weeks + ", minmax(0, 1fr))";
    var html = [];
    for (var i = 0; i < weeks * 7; i++) {
      var dayNum = i - firstDow + 1;
      if (dayNum < 1 || dayNum > dim) {
        html.push('<div class="cell is-out"></div>');
        continue;
      }
      var iso = toISO(new Date(viewYear, viewMonth, dayNum));
      var dow = parseISO(iso).getDay();
      var weekend = dow === 0 || dow === 6;
      var before = iso < PREMIERE;
      var show = !weekend && !before;
      var classes = ["cell"];
      if (!show) classes.push(weekend ? "is-weekend" : "is-before");
      else if (state.noShow[iso]) classes.push("is-noshow");
      else if (iso > todayISO) classes.push("is-future");
      else if (state.watched[iso]) classes.push("is-watched");
      else classes.push("is-unwatched");
      if (iso === todayISO) classes.push("is-today");
      if (state.current && state.current.iso === iso) classes.push("is-current");
      if (selected === iso) classes.push("is-selected");

      if (!show) {
        html.push('<div class="' + classes.join(" ") + '" data-date="' + iso + '"><span class="num">' + dayNum + "</span></div>");
        continue;
      }

      var label = longFmt.format(parseISO(iso));
      var stateWord = state.noShow[iso]
        ? "no show"
        : iso > todayISO
          ? "hasn't aired"
          : state.watched[iso]
            ? "watched"
            : "not watched";
      html.push(
        '<div class="' + classes.join(" ") + '" data-date="' + iso + '" role="gridcell">' +
          '<button type="button" class="mark" data-date="' + iso + '" aria-pressed="' + (state.watched[iso] ? "true" : "false") + '" aria-label="' + label + ", " + stateWord + '."></button>' +
          '<a class="date-link" href="' + showURL(iso) + '" target="_blank" rel="noopener noreferrer" aria-label="Open the ' + label + ' show">' + dayNum + "</a>" +
          (state.current && state.current.iso === iso ? '<span class="current-badge">▶ ' + state.current.minute + 'm</span>' : '<span class="glyph" aria-hidden="true"></span>') +
        "</div>"
      );
    }
    grid.innerHTML = html.join("");
    var buttons = grid.querySelectorAll(".mark");
    for (var b = 0; b < buttons.length; b++) bindMark(buttons[b]);
  }

  function renderStats() {
    var watched = watchedInView();
    var left = backlogCount();
    var streak = streakCount();
    var viewingNow = viewYear === Number(todayISO.slice(0, 4)) && viewMonth === Number(todayISO.slice(5, 7)) - 1;
    statMonth.textContent = String(watched);
    statMonthLabel.textContent = viewingNow ? "listened this month" : "listened in " + MONTHS_SHORT[viewMonth];
    statBacklog.textContent = String(left);
    statBacklogLabel.textContent = "left since " + startPhrase(state.startDate);
    statBacklog.classList.toggle("is-open", left > 0);
    statBacklog.classList.toggle("is-clear", left === 0);
    statStreak.textContent = String(streak);
    statStreak.classList.toggle("is-hot", streak > 0);
    startPreview.textContent = left.toLocaleString() + " weekday " + (left === 1 ? "show" : "shows") + " still open from this date.";

    var oldest = oldestUnwatched();
    if (!oldest) {
      nextUnwatched.disabled = true;
      nextKicker.textContent = "Caught up";
      nextDate.textContent = "Nothing left since " + startPhrase(state.startDate);
    } else {
      nextUnwatched.disabled = false;
      nextKicker.textContent = "▶ Start oldest · not listened";
      nextDate.textContent = nextFmt.format(parseISO(oldest));
    }
  }

  function renderNav() {
    monthLabel.textContent = MONTHS[viewMonth] + " " + viewYear;
    monthSelect.value = String(viewMonth);
    yearSelect.value = String(viewYear);
    prevBtn.disabled = viewYear === 1996 && viewMonth === 1;
    nextBtn.disabled = viewYear === Number(todayISO.slice(0, 4)) && viewMonth === 11;
    grid.setAttribute("aria-label", monthLabel.textContent);
  }

  function renderDayBar() {
    if (!selected || !isShowISO(selected)) {
      daybar.classList.remove("is-picked");
      daybarText.textContent = "Tap a show: ✓ Listened / ✕ Not listened. Hold = no show.";
      openShow.hidden = true;
      noshowBtn.hidden = true;
      currentBtn.hidden = true;
      listenedBtn.hidden = true;
      currentWrap.hidden = true;
      return;
    }
    daybar.classList.add("is-picked");
    var label = barFmt.format(parseISO(selected));
    var status;
    if (state.noShow[selected]) status = "No show";
    else if (selected > todayISO) status = "Hasn't aired";
    else if (state.watched[selected]) status = "✓ Listened";
    else if (selected === todayISO) status = "Today · not listened";
    else status = "✕ Not listened";
    daybarText.textContent = label + " · " + status;
    openShow.hidden = false;
    openShow.href = showURL(selected);
    noshowBtn.hidden = false;
    var off = !!state.noShow[selected];
    noshowBtn.textContent = off ? "Count this day" : "No show";
    noshowBtn.setAttribute("aria-pressed", off ? "true" : "false");
    listenedBtn.hidden = !(selected <= todayISO && !state.noShow[selected]);
    listenedBtn.textContent = state.watched[selected] ? "✕ Mark not listened" : "✓ Mark listened";
    var isCurrent = !!(state.current && state.current.iso === selected);
    currentBtn.hidden = !(selected <= todayISO && !state.noShow[selected]);
    currentBtn.textContent = isCurrent ? "▶ Currently listening · " + state.current.minute + "m" : "▶ Currently listening";
    currentBtn.setAttribute("aria-pressed", isCurrent ? "true" : "false");
    currentWrap.hidden = !isCurrent;
    if (isCurrent) { currentTime.value = String(state.current.minute); currentMinute.textContent = String(state.current.minute); }
    if (isCurrent) daybarText.textContent = label + " · Currently listening · minute " + state.current.minute + " of 60";
  }

  function render() {
    document.body.dataset.today = todayISO;
    document.body.dataset.start = state.startDate;
    clampView();
    renderNav();
    renderStats();
    renderGrid();
    renderDayBar();
    if (dialog.open) updateBulkPreview();
  }

  function pendingInRange(from, to) {
    if (!isISO(from) || !isISO(to)) return { total: 0, fresh: 0, bad: true };
    if (from > to) {
      var swap = from;
      from = to;
      to = swap;
    }
    if (from < PREMIERE) from = PREMIERE;
    if (to > todayISO) to = todayISO;
    if (from > to) return { total: 0, fresh: 0, bad: false };
    var total = 0;
    var fresh = 0;
    eachDate(from, to, function (iso) {
      if (!canWatch(iso) && !(isShowISO(iso) && iso <= todayISO)) return;
      if (state.noShow[iso] || !isShowISO(iso) || iso > todayISO) return;
      total++;
      if (!state.watched[iso]) fresh++;
    });
    return { total: total, fresh: fresh, bad: false };
  }

  function updateBulkPreview() {
    var count = pendingInRange(fromInput.value, toInput.value);
    if (count.bad) {
      bulkApply.disabled = true;
      bulkApply.textContent = "Mark weekdays listened";
      return;
    }
    if (!count.fresh) {
      bulkApply.disabled = true;
      bulkApply.textContent = count.total ? "Those days are already marked" : "No weekday shows in that range";
      return;
    }
    bulkApply.disabled = false;
    bulkApply.textContent = "Mark " + count.fresh.toLocaleString() + " weekday" + (count.fresh === 1 ? "" : "s") + " watched";
  }

  function openTools() {
    startInput.min = PREMIERE;
    startInput.max = todayISO;
    fromInput.min = PREMIERE;
    fromInput.max = todayISO;
    toInput.min = PREMIERE;
    toInput.max = todayISO;
    startInput.value = state.startDate;
    fromInput.value = state.startDate;
    toInput.value = shiftISO(todayISO, -1);
    updateBulkPreview();
    dialog.showModal();
  }

  function applyBulk() {
    var from = fromInput.value;
    var to = toInput.value;
    if (!isISO(from) || !isISO(to)) return;
    if (from > to) {
      var swap = from;
      from = to;
      to = swap;
    }
    if (from < PREMIERE) from = PREMIERE;
    if (to > todayISO) to = todayISO;
    var n = 0;
    eachDate(from, to, function (iso) {
      if (!canWatch(iso) || state.watched[iso]) return;
      state.watched[iso] = true;
      n++;
    });
    if (!n) {
      updateBulkPreview();
      return;
    }
    persist();
    dialog.close();
    render();
    toast("Marked " + n.toLocaleString() + " shows as watched");
  }

  function download() {
    var blob = new Blob([JSON.stringify(exportObj(), null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "democracy-now-progress.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1500);
    toast("Exported progress");
  }

  function importParsed(parsed) {
    var slice = parsed;
    if (window.AppsBackup && AppsBackup.isUnifiedBackup(parsed)) {
      slice = AppsBackup.getAppSlice(parsed, "democracy-now");
      if (!slice) {
        toast("No Democracy Now data in that file");
        return;
      }
    }
    if (!slice || typeof slice !== "object" || !Array.isArray(slice.watched)) {
      toast("That file isn't a progress backup");
      return;
    }
    state = normalize(slice);
    persist();
    selected = null;
    if (dialog.open) dialog.close();
    render();
    var n = Object.keys(state.watched).length;
    toast("Imported " + n.toLocaleString() + " watched " + (n === 1 ? "show" : "shows"));
  }

  document.getElementById("open-tools").addEventListener("click", openTools);
  prevBtn.addEventListener("click", function () { shiftMonth(-1); });
  nextBtn.addEventListener("click", function () { shiftMonth(1); });
  todayBtn.addEventListener("click", function () {
    viewYear = Number(todayISO.slice(0, 4));
    viewMonth = Number(todayISO.slice(5, 7)) - 1;
    selected = isShowISO(todayISO) ? todayISO : null;
    render();
  });
  monthSelect.addEventListener("change", function () {
    viewMonth = Number(monthSelect.value);
    clampView();
    render();
  });
  yearSelect.addEventListener("change", function () {
    viewYear = Number(yearSelect.value);
    clampView();
    render();
  });
  nextUnwatched.addEventListener("click", function () {
    var iso = oldestUnwatched();
    if (!iso) return;
    var d = parseISO(iso);
    viewYear = d.getFullYear();
    viewMonth = d.getMonth();
    selected = iso;
    state.current = { iso: iso, minute: (state.current && state.current.iso === iso) ? state.current.minute : 0 };
    persist(); render();
    window.open(showURL(iso), "_blank", "noopener,noreferrer");
  });
  listenedBtn.addEventListener("click", function () {
    if (!selected) return;
    if (state.watched[selected]) delete state.watched[selected];
    else { state.watched[selected] = true; if (state.current && state.current.iso === selected) state.current = null; }
    persist(); render();
  });
  noshowBtn.addEventListener("click", function () {
    if (selected) toggleNoShow(selected);
  });
  currentBtn.addEventListener("click", function () {
    if (!selected) return;
    if (state.current && state.current.iso === selected) state.current = null;
    else state.current = { iso: selected, minute: 0 };
    persist(); render();
  });
  currentTime.addEventListener("input", function () {
    if (!state.current) return;
    state.current.minute = Math.max(0, Math.min(60, Number(currentTime.value) || 0));
    currentMinute.textContent = String(state.current.minute);
    persist();
  });
  currentTime.addEventListener("change", function () { render(); });
  startInput.addEventListener("change", function () {
    var value = startInput.value;
    if (!isISO(value)) return;
    if (value < PREMIERE) value = PREMIERE;
    if (value > todayISO) value = todayISO;
    startInput.value = value;
    state.startDate = value;
    persist();
    render();
  });
  fromInput.addEventListener("change", updateBulkPreview);
  toInput.addEventListener("change", updateBulkPreview);
  bulkApply.addEventListener("click", applyBulk);
  document.getElementById("export-json").addEventListener("click", download);
  document.getElementById("import-json").addEventListener("click", function () {
    fileInput.click();
  });
  fileInput.addEventListener("change", function () {
    var file = fileInput.files && fileInput.files[0];
    fileInput.value = "";
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        importParsed(JSON.parse(String(reader.result || "")));
      } catch (e) {
        toast("Could not read that file");
      }
    };
    reader.readAsText(file);
  });

  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") refreshToday();
  });

  fillMonths();
  fillYears();
  render();
})();
