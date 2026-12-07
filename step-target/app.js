(function () {
  "use strict";

  var C = window.StepTargetCalc;
  var STORAGE_KEY = "step-target-v1";
  var APP_ID = "step-target";
  var EXPORT_FORMAT = "step-target";
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  var state = null;
  var editingISO = null;
  var toastTimer = null;
  var liveTimer = null;
  var storageBlocked = false;
  var dropISO = null;
  var replaceAll = false;
  var dirtyToday = false;
  var dirtyDay = false;
  var els = {};

  function defaultState() {
    return {
      version: 1,
      asOf: "2026-11-20",
      period: "year",
      baselines: { week: null, month: null, year: 29067 },
      targets: { week: 30000, month: 30000, year: 30000 },
      days: {},
      calMonth: "2026-11",
    };
  }

  function sanitize(raw) {
    var fallback = defaultState();
    if (!raw || typeof raw !== "object") return fallback;
    var period = raw.period === "week" || raw.period === "month" || raw.period === "year" ? raw.period : fallback.period;
    var asOf = C.isRealISO(raw.asOf) ? raw.asOf : fallback.asOf;
    var hasBaselines = !!(raw.baselines && typeof raw.baselines === "object");
    var hasTargets = !!(raw.targets && typeof raw.targets === "object");
    var baselines = {
      week: hasBaselines ? C.cleanSteps(raw.baselines.week) : fallback.baselines.week,
      month: hasBaselines ? C.cleanSteps(raw.baselines.month) : fallback.baselines.month,
      year: hasBaselines ? C.cleanSteps(raw.baselines.year) : fallback.baselines.year,
    };
    var targets = {
      week: hasTargets ? C.cleanSteps(raw.targets.week) : fallback.targets.week,
      month: hasTargets ? C.cleanSteps(raw.targets.month) : fallback.targets.month,
      year: hasTargets ? C.cleanSteps(raw.targets.year) : fallback.targets.year,
    };
    var days = {};
    if (raw.days && typeof raw.days === "object") {
      Object.keys(raw.days).forEach(function (key) {
        if (!C.isRealISO(key)) return;
        var steps = C.cleanSteps(raw.days[key]);
        if (steps == null) return;
        days[key] = steps;
      });
    }
    var calMonth = /^\d{4}-\d{2}$/.test(raw.calMonth || "") ? raw.calMonth : asOf.slice(0, 7);
    if (!C.isRealISO(calMonth + "-01")) calMonth = asOf.slice(0, 7);
    return {
      version: 1,
      asOf: asOf,
      period: period,
      baselines: baselines,
      targets: targets,
      days: days,
      calMonth: calMonth,
    };
  }

  function readStore() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return sanitize(JSON.parse(raw));
    } catch (e) {
      return "corrupt";
    }
  }

  function load() {
    var stored = readStore();
    if (stored === "corrupt") {
      storageBlocked = true;
      return defaultState();
    }
    if (!stored) return defaultState();
    return stored;
  }

  /* A save may drop only the one day the user just cleared.
     Any other missing day is put back, so a bad write cannot erase the log. */
  function keepStoredDays() {
    var stored = readStore();
    if (!stored || stored === "corrupt") return;
    var restored = false;
    Object.keys(stored.days).forEach(function (iso) {
      if (iso === dropISO) return;
      if (!Object.prototype.hasOwnProperty.call(state.days, iso)) {
        state.days[iso] = stored.days[iso];
        restored = true;
      }
    });
    if (restored) toast("Kept steps that were about to be erased");
  }

  function save() {
    if (storageBlocked) {
      toast("Saved steps could not be read, so they were left untouched");
      return false;
    }
    if (!replaceAll) keepStoredDays();
    replaceAll = false;
    dropISO = null;
    try {
      var json = JSON.stringify(state);
      localStorage.setItem(STORAGE_KEY, json);
      if (localStorage.getItem(STORAGE_KEY) !== json) throw new Error("check");
      return true;
    } catch (e) {
      toast("Could not save on this phone");
      return false;
    }
  }

  function putSteps(iso, steps, allowShorter) {
    var has = Object.prototype.hasOwnProperty.call(state.days, iso);
    var prev = has ? state.days[iso] : null;
    if (!allowShorter && prev != null && steps < prev && String(steps).length < String(prev).length) return false;
    if (has && prev === steps) return false;
    state.days[iso] = steps;
    return true;
  }

  function dropSteps(iso) {
    if (!Object.prototype.hasOwnProperty.call(state.days, iso)) return false;
    dropISO = iso;
    delete state.days[iso];
    return true;
  }

  /* live: while typing, never delete, and don't replace a saved day with a shorter partial.
     hide: the app is leaving, so keep a valid number even if it is shorter, and never delete.
     done: the field was left. A blank field clears the day only if they actually edited it. */
  function applyField(iso, raw, mode, dirty) {
    var read = readStepsField(raw);
    if (read.error) return "error";
    if (read.empty) {
      if (mode === "done" && dirty && dropSteps(iso)) return "changed";
      return "same";
    }
    if (putSteps(iso, read.steps, mode !== "live")) return "changed";
    return "same";
  }

  function flushShown(mode) {
    var changed = false;
    var todayResult = applyField(todayISO(), els.todaySteps.value, mode, dirtyToday);
    if (todayResult === "error") {
      if (mode === "done") setError(els.todayError, "Use a whole number from 0 to 250,000.");
    } else setError(els.todayError, "");
    if (todayResult === "changed") changed = true;
    if (mode === "done") dirtyToday = false;
    if (editingISO && els.dayDialog.open) {
      var dayResult = applyField(editingISO, els.daySteps.value, mode, dirtyDay);
      if (dayResult === "error") {
        if (mode !== "live") setError(els.dayError, "Use a whole number from 0 to 250,000.");
      } else setError(els.dayError, "");
      if (dayResult === "changed") changed = true;
      if (mode === "done") dirtyDay = false;
    }
    if (changed) save();
    return changed;
  }

  function scheduleLive() {
    clearTimeout(liveTimer);
    liveTimer = setTimeout(function () {
      if (flushShown("live")) render();
    }, 450);
  }

  function flushHidden() {
    clearTimeout(liveTimer);
    if (flushShown("hide")) render();
  }

  function activeInput() {
    return {
      period: state.period,
      asOf: state.asOf,
      baseline: state.baselines[state.period],
      target: state.targets[state.period],
      days: state.days,
    };
  }

  function todayISO() {
    return C.formatISO(new Date());
  }

  function pretty(iso, withYear) {
    var date = C.parseISO(iso);
    if (!date) return iso || "";
    var text = MONTHS_SHORT[date.getMonth()] + " " + date.getDate();
    if (withYear) text += ", " + date.getFullYear();
    return text;
  }

  function prettyLong(iso) {
    var date = C.parseISO(iso);
    if (!date) return iso || "";
    return WEEKDAYS[date.getDay()] + ", " + MONTHS_SHORT[date.getMonth()] + " " + date.getDate();
  }

  function formatSteps(n) {
    if (n == null || !isFinite(n)) return "—";
    return Math.round(n).toLocaleString("en-US");
  }

  function compactSteps(n) {
    var rounded = Math.round(n);
    if (rounded >= 10000) {
      var thousands = rounded / 1000;
      var text = thousands >= 100 ? String(Math.round(thousands)) : String(Math.round(thousands * 10) / 10);
      return text.replace(/\.0$/, "") + "k";
    }
    if (rounded >= 1000) return String(Math.round(rounded / 100) / 10).replace(/\.0$/, "") + "k";
    return String(rounded);
  }

  function periodNoun(period) {
    if (period === "week") return "week";
    if (period === "month") return "month";
    return "year";
  }

  function rangeLabel(result) {
    if (!result.bounds) return "";
    if (result.period === "year") return result.asOf.slice(0, 4);
    if (result.period === "month") {
      var monthDate = C.parseISO(result.bounds.start);
      return MONTHS[monthDate.getMonth()] + " " + monthDate.getFullYear();
    }
    var start = C.parseISO(result.bounds.start);
    var end = C.parseISO(result.bounds.end);
    var startText = MONTHS_SHORT[start.getMonth()] + " " + start.getDate();
    var endText = start.getMonth() === end.getMonth()
      ? String(end.getDate())
      : MONTHS_SHORT[end.getMonth()] + " " + end.getDate();
    return startText + "–" + endText;
  }

  function dayCount(n, singular, plural) {
    return n + " " + (n === 1 ? singular : plural);
  }

  function sentence(result) {
    var noun = periodNoun(result.period);
    var target = formatSteps(result.target);
    if (result.status === "need-target") {
      return "Set a daily step target for this " + noun + ".";
    }
    if (result.status === "need-baseline") {
      var loggedNote = result.loggedElapsedCount
        ? " " + dayCount(result.loggedElapsedCount, "day is", "days are") + " already logged."
        : "";
      return "Enter your average through " + pretty(result.asOf) + ", or log each remaining day from " +
        pretty(result.bounds.start) + " to " + pretty(result.asOf) + "." + loggedNote;
    }
    if (result.status === "done" || result.status === "short") {
      var finalAvg = formatSteps(result.knownSteps / result.totalDays);
      if (result.status === "done") {
        return "This " + noun + " averaged " + finalAvg + " steps a day. That meets your " + target + " target.";
      }
      return "This " + noun + " averaged " + finalAvg + " steps a day, " + formatSteps(result.gapSteps) +
        " steps under a " + target + " daily average.";
    }
    if (result.status === "ahead") {
      return "A " + target + " average is already locked in for this " + noun + ", even if every open day is 0.";
    }
    var pace = formatSteps(result.paceSteps);
    var avg = formatSteps(result.averageSoFar);
    var open = result.openCount === 1 ? "day needs" : result.openCount + " days need";
    var loggedAhead = result.loggedUpcomingCount
      ? " " + dayCount(result.loggedUpcomingCount, "later day is", "later days are") + " already logged."
      : "";
    return "Average so far is " + avg + " through " + pretty(result.asOf) +
      ". To finish the " + noun + " at " + target + ", the next " + open + " to average " + pace + "." + loggedAhead;
  }

  function todayStory() {
    var today = todayISO();
    var steps = Object.prototype.hasOwnProperty.call(state.days, today) ? state.days[today] : null;
    return C.storyFor(activeInput(), today, steps);
  }

  function heroBits(result) {
    if (result.status === "need-target") {
      return { kicker: "Set a target", num: "—", sub: "Choose a daily average" };
    }
    if (result.status === "need-baseline") {
      return { kicker: "Needed each day", num: "—", sub: "Add your average so far" };
    }
    if (result.status === "done" || result.status === "short") {
      return {
        kicker: "Final average",
        num: formatSteps(result.knownSteps / result.totalDays),
        sub: result.status === "done" ? "Target met" : "Under the target",
      };
    }
    if (result.status === "ahead") {
      return { kicker: "Needed each day", num: "0", sub: "Target already reached" };
    }
    var story = todayStory();
    var todayTarget = story.goal > 0 ? story.goal : result.paceSteps;
    var sub = "next " + dayCount(result.openCount, "day", "days");
    if (story.steps != null && story.remainPace != null) {
      sub = formatSteps(story.remainPace) + " for the next " + dayCount(result.openCount, "day", "days");
    }
    return {
      kicker: "Today's target",
      num: formatSteps(todayTarget),
      sub: sub,
    };
  }

  function dayMark(result) {
    if (result.status === "need-pace" && result.paceSteps > 0) {
      return { steps: result.paceSteps, name: "pace" };
    }
    if (result.target > 0) return { steps: result.target, name: "goal" };
    return null;
  }

  function renderToday(result) {
    var today = todayISO();
    var logged = Object.prototype.hasOwnProperty.call(state.days, today);
    var steps = logged ? state.days[today] : null;
    var story = todayStory();
    var mark = story.goal > 0 ? { steps: story.goal, name: story.goalName || "pace" } : dayMark(result);
    els.todayDate.textContent = prettyLong(today);
    els.todaySave.textContent = logged ? "Update" : "Save";
    if (document.activeElement !== els.todaySteps) {
      els.todaySteps.value = steps == null ? "" : String(steps);
    }
    els.todayCard.classList.remove("met", "short");
    els.todayStatus.classList.remove("met", "short");
    els.todayFill.classList.remove("met", "short");
    if (!mark) {
      els.todayMeter.hidden = true;
      els.todayStatus.textContent = steps == null
        ? "Enter today’s steps. Set a daily target to see if the day is on pace."
        : formatSteps(steps) + " saved for today.";
      return;
    }
    els.todayMeter.hidden = false;
    var ratio = steps == null ? 0 : steps / mark.steps;
    var width = Math.max(0, Math.min(100, ratio * 100));
    els.todayFill.style.width = width + "%";
    var noun = mark.name === "pace" ? "pace" : "goal";
    if (steps == null) {
      els.todayStatus.textContent = "No steps yet. Today’s " + noun + " is " + formatSteps(mark.steps) + ".";
      return;
    }
    var ahead = steps - mark.steps;
    var pct = Math.round(ratio * 100);
    if (ahead >= 0) {
      els.todayCard.classList.add("met");
      els.todayStatus.classList.add("met");
      els.todayFill.classList.add("met");
      var doneWord = ahead > 0
        ? formatSteps(ahead) + " ahead."
        : (mark.name === "pace" ? "On pace." : "Goal met.");
      els.todayStatus.textContent = pct + "% of the " + formatSteps(mark.steps) + " " + noun + ". " + doneWord;
      return;
    }
    els.todayCard.classList.add("short");
    els.todayStatus.classList.add("short");
    els.todayFill.classList.add("short");
    els.todayStatus.textContent = formatSteps(steps) + " of " + formatSteps(mark.steps) +
      " · " + pct + "% · short " + formatSteps(-ahead) + ".";
  }

  function renderHero(result) {
    var bits = heroBits(result);
    els.heroKicker.textContent = bits.kicker;
    els.heroNum.textContent = bits.num;
    els.heroSub.textContent = bits.sub;
    els.avgNum.textContent = result.averageSoFar == null ? "—" : formatSteps(result.averageSoFar);
    els.avgSub.textContent = result.averageSoFar == null ? "Not enough yet" : "through " + pretty(state.asOf);
    var showMeter = result.averageSoFar != null && result.target > 0;
    els.meter.hidden = !showMeter;
    if (showMeter) {
      var ratio = result.averageSoFar / result.target;
      els.meterNow.textContent = formatSteps(result.averageSoFar) + " now";
      els.meterGoal.textContent = formatSteps(result.target) + " target";
      els.meterFill.style.width = Math.max(0, Math.min(100, ratio * 100)) + "%";
      els.meterFill.classList.toggle("over", ratio >= 1);
    }
    els.sentence.textContent = sentence(result);
    els.headerSub.textContent = rangeLabel(result) + " · through " + pretty(state.asOf);
  }

  function renderStats(result) {
    var logged = result.loggedElapsedCount + result.loggedUpcomingCount;
    els.statTarget.textContent = formatSteps(result.target);
    els.statLeft.textContent = result.bounds ? String(result.openCount) : "—";
    els.statGap.textContent = result.status === "need-target" || result.status === "need-baseline"
      ? "—"
      : formatSteps(result.gapSteps);
    els.statLogged.textContent = String(logged);
  }

  function renderPeriods() {
    document.querySelectorAll("[data-period]").forEach(function (button) {
      var on = button.getAttribute("data-period") === state.period;
      button.setAttribute("aria-selected", on ? "true" : "false");
    });
    els.weekHint.hidden = state.period !== "week";
    var noun = periodNoun(state.period);
    els.baselineLabel.textContent = "Average so far this " + noun;
    els.targetLabel.textContent = noun.charAt(0).toUpperCase() + noun.slice(1) + " target, steps per day";
  }

  function ordinal(n) {
    var teen = n % 100;
    if (teen >= 11 && teen <= 13) return n + "th";
    if (n % 10 === 1) return n + "st";
    if (n % 10 === 2) return n + "nd";
    if (n % 10 === 3) return n + "rd";
    return n + "th";
  }

  function prettyOrd(iso) {
    var date = C.parseISO(iso);
    if (!date) return iso || "";
    return MONTHS_SHORT[date.getMonth()] + " " + ordinal(date.getDate());
  }

  function targetPhrase(result) {
    var amount = compactSteps(result.target);
    if (result.period === "year") return amount + " for " + result.bounds.start.slice(0, 4);
    if (result.period === "month") return amount + " for " + MONTHS[C.parseISO(result.bounds.start).getMonth()];
    return amount + " for this week";
  }

  function rangePhrase(start, end, count) {
    if (!start || !end || !(count > 0) || start > end) return "";
    var noun = count === 1 ? "day" : "days";
    var tally = "(" + count + "\u00a0" + noun + ")";
    if (start === end) return "on " + prettyOrd(start) + " " + tally;
    return "from " + prettyOrd(start) + " to " + prettyOrd(end) + " " + tally;
  }

  function remainRange(story) {
    var count = story.blank ? story.openAfter + story.holesBefore : story.after.openCount;
    return rangePhrase(story.from, story.to, count);
  }

  function storyCopy(story) {
    var after = story.after;
    if (!story.inPeriod) {
      return {
        kicker: "",
        pace: "",
        line: "This day sits outside the current " + periodNoun(state.period) + ". The number is saved, and it counts when that period includes it.",
      };
    }
    if (after.target == null) {
      return { kicker: "", pace: "", line: "Set a daily target in Settings to see the remaining pace." };
    }
    if (!after.covered) {
      return { kicker: "", pace: "", line: "Set your average so far in Settings. Then this day can update the pace." };
    }
    if (story.blank) {
      var waitingRange = remainRange(story);
      var waiting = waitingRange
        ? "Add this day’s steps. The average " + waitingRange + " updates from there."
        : "Add this day’s steps to update what’s left.";
      return { kicker: "", pace: "", line: waiting };
    }
    var phrase = targetPhrase(after);
    if (after.status === "ahead" || after.status === "done" || story.remainPace === 0) {
      var aheadRange = remainRange(story);
      var aheadLine = aheadRange
        ? aheadRange.charAt(0).toUpperCase() + aheadRange.slice(1) + " you don’t have to make any of it up."
        : "You don’t have to make any of it up on the days still open.";
      return { kicker: "You’re already set", pace: "", line: "to average " + phrase + ". " + aheadLine };
    }
    if (story.remainPace == null) {
      return { kicker: "Short", pace: "", line: "Every day is logged, and the average finished under " + phrase + "." };
    }
    return {
      kicker: "You’ll need to average",
      pace: formatSteps(story.remainPace) + " steps",
      line: remainRange(story) + " to average " + phrase + ".",
    };
  }

  function dayResult(story) {
    if (story.blank || story.steps == null) return "";
    var count = "You got " + formatSteps(story.steps) + " steps on " + prettyOrd(story.iso);
    if (!(story.goal > 0)) return count + ".";
    if (story.steps > story.goal) return count + "\nand beat your goal.";
    if (story.steps === story.goal) return count + "\nand met your goal.";
    return count + "\nand missed your goal.";
  }

  function gaugeScale(goal, steps) {
    var value = steps == null ? 0 : steps;
    if (!(goal > 0)) {
      return { max: Math.max(value, 10000), goalT: null, percent: null, endPercent: null };
    }
    var ratio = value / goal;
    var percent = Math.round(ratio * 100);
    if (ratio <= 1) {
      return { max: goal, goalT: 1, percent: percent, endPercent: 100 };
    }
    return {
      max: value,
      goalT: goal / value,
      percent: percent,
      endPercent: percent,
    };
  }

  function formatPercent(percent) {
    return percent + "%";
  }

  function gaugePoint(cx, cy, radius, t) {
    var theta = Math.PI * (1 - t);
    return [cx + radius * Math.cos(theta), cy - radius * Math.sin(theta)];
  }

  function gaugeArc(cx, cy, radius, t0, t1) {
    var start = gaugePoint(cx, cy, radius, t0);
    var commands = ["M " + start[0].toFixed(2) + " " + start[1].toFixed(2)];
    var span = t1 - t0;
    var steps = Math.max(1, Math.ceil(span / 0.45));
    var i;
    for (i = 1; i <= steps; i += 1) {
      var end = gaugePoint(cx, cy, radius, t0 + span * (i / steps));
      commands.push("A " + radius + " " + radius + " 0 0 1 " + end[0].toFixed(2) + " " + end[1].toFixed(2));
    }
    return commands.join(" ");
  }

  function renderGauge(steps, goal) {
    var value = steps == null ? 0 : steps;
    var scale = gaugeScale(goal, value);
    var width = 460;
    var cx = 188;
    var cy = 132;
    var radius = 100;
    var minY = cy - radius - 14;
    var maxY = cy + 14;
    var tNeedle = scale.max > 0 ? Math.max(0, Math.min(1, value / scale.max)) : 0;
    var label = steps == null ? "No steps yet" : formatSteps(steps) + " steps";
    if (scale.percent != null) label += ", " + formatPercent(scale.percent) + " of the goal";
    var parts = [];
    parts.push("");
    parts.push('<path d="' + gaugeArc(cx, cy, radius, 0, 1) + '" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="18" stroke-linecap="round"/>');
    if (tNeedle > 0.012) {
      parts.push('<path d="' + gaugeArc(cx, cy, radius, 0, tNeedle) + '" fill="none" stroke="#fff" stroke-width="18" stroke-linecap="round"/>');
    }
    var tick;
    for (tick = 0; tick <= 8; tick += 1) {
      var outer = gaugePoint(cx, cy, radius - 16, tick / 8);
      var inner = gaugePoint(cx, cy, radius - 28, tick / 8);
      parts.push('<line x1="' + outer[0].toFixed(2) + '" y1="' + outer[1].toFixed(2) + '" x2="' + inner[0].toFixed(2) + '" y2="' + inner[1].toFixed(2) + '" stroke="rgba(255,255,255,0.9)" stroke-width="' + (tick % 2 ? 2 : 3) + '" stroke-linecap="round"/>');
    }
    if (scale.goalT != null && scale.goalT < 0.98) {
      var markOut = gaugePoint(cx, cy, radius + 8, scale.goalT);
      var markIn = gaugePoint(cx, cy, radius - 18, scale.goalT);
      parts.push('<line x1="' + markOut[0].toFixed(2) + '" y1="' + markOut[1].toFixed(2) + '" x2="' + markIn[0].toFixed(2) + '" y2="' + markIn[1].toFixed(2) + '" stroke="rgba(0,0,0,0.55)" stroke-width="6" stroke-linecap="round"/>');
    }
    function beside(t) {
      var at = Math.max(0, Math.min(1, t));
      var spot = gaugePoint(cx, cy, radius + 36, at);
      var anchor = at < 0.42 ? "end" : "start";
      return {
        x: spot[0],
        y: spot[1],
        anchor: anchor,
      };
    }
    function measure(text, font) {
      var w = 0;
      var i;
      for (i = 0; i < text.length; i += 1) {
        var c = text.charAt(i);
        if (c === " ") w += font * 0.34;
        else if (c === "," || c === "." || c === "%") w += font * 0.42;
        else if (c >= "0" && c <= "9") w += font * 0.62;
        else w += font * 0.58;
      }
      return w;
    }
    function callout(x, y, anchor, lines, size, withTrophy) {
      var font = size || 15;
      var gap = Math.round(font * 0.95);
      var padX = 12;
      var padY = 8;
      var icon = withTrophy ? 26 : 0;
      var maxW = 0;
      lines.forEach(function (line) {
        var w = measure(line, font);
        if (w > maxW) maxW = w;
      });
      var boxW = maxW + padX * 2 + icon;
      var boxH = font + (lines.length - 1) * gap + padY * 2;
      var top = y - font * 0.8 - padY;
      if (top < minY) minY = top;
      if (top + boxH > maxY) maxY = top + boxH;
      var left = anchor === "end" ? x - boxW + padX : x - padX;
      var bubble = Math.min(20, boxH / 2);
      parts.push('<rect x="' + left.toFixed(1) + '" y="' + top.toFixed(1) + '" width="' + boxW.toFixed(1) + '" height="' + boxH.toFixed(1) + '" rx="' + bubble.toFixed(1) + '" fill="rgba(255,255,255,0.2)" stroke="#fff" stroke-width="1.75"/>');
      if (withTrophy) {
        var medalX = anchor === "end" ? left + boxW - padX - 12 : left + padX + 12;
        trophy(medalX, top + boxH / 2 + 2);
      }
      var textX = anchor === "end" ? left + boxW - padX - icon : left + padX + icon;
      parts.push('<text x="' + textX.toFixed(1) + '" y="' + y.toFixed(1) + '" text-anchor="' + anchor + '" fill="#fff" font-size="' + font + '" font-weight="700">');
      lines.forEach(function (line, i) {
        parts.push('<tspan x="' + textX.toFixed(1) + '"' + (i ? ' dy="' + gap + '"' : "") + ">" + line + "</tspan>");
      });
      parts.push("</text>");
    }
    function trophy(x, y) {
      var top = y - 11;
      parts.push('<path d="M' + (x - 8) + " " + (top + 2) + " c-5 0.4 -6.6 6.4 -1.4 7.8" + '" fill="none" stroke="#f6c445" stroke-width="2" stroke-linecap="round"/>');
      parts.push('<path d="M' + (x + 8) + " " + (top + 2) + " c5 0.4 6.6 6.4 1.4 7.8" + '" fill="none" stroke="#f6c445" stroke-width="2" stroke-linecap="round"/>');
      parts.push('<path d="M' + (x - 7.2) + " " + top + " h14.4 v5 c0 4.6 -3.2 8 -7.2 8 s-7.2 -3.4 -7.2 -8 z" + '" fill="#f6c445"/>');
      parts.push('<rect x="' + (x - 1.6) + '" y="' + (top + 13.2) + '" width="3.2" height="3.2" fill="#f6c445"/>');
      parts.push('<rect x="' + (x - 6) + '" y="' + (top + 16.2) + '" width="12" height="2.6" rx="0.6" fill="#f6c445"/>');
    }
    var goalWhere = scale.goalT == null ? null : (scale.goalT > 0.98 ? 1 : scale.goalT);
    var goalSide = goalWhere == null ? null : beside(goalWhere);
    var stepSide = steps != null && scale.percent != null ? beside(tNeedle) : null;
    if (goalSide && stepSide && goalSide.anchor === stepSide.anchor && Math.abs(goalSide.y - stepSide.y) < 82) {
      var mid = (goalSide.y + stepSide.y) / 2;
      if (stepSide.y >= goalSide.y) {
        goalSide.y = mid - 42;
        stepSide.y = mid + 42;
      } else {
        stepSide.y = mid - 42;
        goalSide.y = mid + 42;
      }
    }
    if (goal > 0 && goalSide) {
      callout(goalSide.x, goalSide.y, goalSide.anchor, ["target", formatSteps(goal) + " steps"], 15, true);
    }
    if (stepSide) {
      callout(stepSide.x, stepSide.y - 4, stepSide.anchor, [formatSteps(steps) + " steps", formatPercent(scale.percent)], 17, false);
    }
    var tip = gaugePoint(cx, cy, radius - 40, tNeedle);
    parts.push('<line x1="' + cx + '" y1="' + cy + '" x2="' + tip[0].toFixed(2) + '" y2="' + tip[1].toFixed(2) + '" stroke="#fff" stroke-width="6" stroke-linecap="round"/>');
    parts.push('<circle cx="' + cx + '" cy="' + cy + '" r="9" fill="#fff"/>');
    var viewTop = Math.floor(minY - 6);
    var viewHeight = Math.ceil(maxY + 10 - viewTop);
    parts[0] = '<svg viewBox="0 ' + viewTop + " " + width + " " + viewHeight + '" role="img" aria-label="' + label + '">';
    parts.push("</svg>");
    els.gauge.innerHTML = parts.join("");
    return scale;
  }

  function renderStory() {
    if (!editingISO) return;
    var date = C.parseISO(editingISO);
    els.storyWeekday.textContent = date ? WEEKDAYS[date.getDay()] : "";
    els.storyDate.textContent = date ? MONTHS_SHORT[date.getMonth()] + " " + date.getDate() + ", " + date.getFullYear() : "";
    var read = readStepsField(els.daySteps.value);
    var logged = Object.prototype.hasOwnProperty.call(state.days, editingISO);
    var editing = document.activeElement === els.daySteps;
    els.dayClear.hidden = !editing || (!logged && (read.empty || !!read.error));
    if (read.error) {
      setError(els.dayError, read.error);
      return;
    }
    setError(els.dayError, "");
    var story = C.storyFor(activeInput(), editingISO, read.steps);
    var copy = storyCopy(story);
    renderGauge(story.steps, story.goal);
    els.storyResult.textContent = dayResult(story);
    els.dayDialog.classList.toggle("met", !!story.met);
    els.storyVersus.textContent = "";
    els.storyKicker.textContent = copy.kicker;
    els.storyPace.textContent = copy.pace;
    els.storyLine.textContent = copy.line;
  }

  function inRange(iso, start, end) {
    return iso >= start && iso <= end;
  }

  function renderCalendar(result) {
    var monthDate = C.parseISO(state.calMonth + "-01");
    els.calTitle.textContent = MONTHS[monthDate.getMonth()] + " " + monthDate.getFullYear();
    var gridStart = C.formatISO(C.addDays(monthDate, -monthDate.getDay()));
    var monthEnd = C.formatISO(new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0));
    var monthEndDate = C.parseISO(monthEnd);
    var gridEnd = C.formatISO(C.addDays(monthEndDate, 6 - monthEndDate.getDay()));
    var today = todayISO();
    els.calGrid.replaceChildren();
    C.eachDay(gridStart, gridEnd).forEach(function (iso) {
      var date = C.parseISO(iso);
      var button = document.createElement("button");
      button.type = "button";
      button.className = "day";
      button.setAttribute("data-date", iso);
      var inMonth = iso.slice(0, 7) === state.calMonth;
      var inPeriod = result.bounds && inRange(iso, result.bounds.start, result.bounds.end);
      var logged = Object.prototype.hasOwnProperty.call(state.days, iso);
      if (!inMonth) button.classList.add("other-month");
      if (inPeriod) button.classList.add("in-period");
      else button.classList.add("outside");
      var dayGoal = null;
      if (logged) {
        var dayStory = iso === today ? todayStory() : C.storyFor(activeInput(), iso, state.days[iso]);
        if (dayStory.goal > 0) dayGoal = dayStory.goal;
      }
      if (logged) {
        button.classList.add("logged");
        if (dayGoal != null) button.classList.add(state.days[iso] >= dayGoal ? "met" : "short");
      } else if (inPeriod && result.baseline != null && iso <= state.asOf) button.classList.add("assumed");
      if (iso === state.asOf) button.classList.add("asof");
      if (iso === today && iso !== state.asOf) button.classList.add("real-today");

      var num = document.createElement("span");
      num.className = "day-num";
      num.textContent = String(date.getDate());
      var steps = document.createElement("span");
      steps.className = "day-steps";
      steps.textContent = logged ? compactSteps(state.days[iso]) : "";
      button.appendChild(num);
      button.appendChild(steps);

      var label = prettyLong(iso);
      if (logged) {
        label += ", " + formatSteps(state.days[iso]) + " steps";
        if (button.classList.contains("met")) label += ", met the day";
        if (button.classList.contains("short")) label += ", short of the day";
      } else if (button.classList.contains("assumed")) label += ", using your average";
      else label += ", not logged";
      button.setAttribute("aria-label", label);
      els.calGrid.appendChild(button);
    });
    if (result.status === "need-target" || result.status === "need-baseline") {
      els.legend.textContent = "Logged days show their step count. A dot uses your average. The ring is the average date.";
    } else {
      els.legend.textContent = "Green met that day's target. Red is short of it. A dot uses your average. The ring is the average date.";
    }
  }

  function addExplainText(text, className) {
    var p = document.createElement("p");
    if (className) p.className = className;
    p.textContent = text;
    els.explainBody.appendChild(p);
  }

  function addExplainHeading(text) {
    var h = document.createElement("h3");
    h.textContent = text;
    els.explainBody.appendChild(h);
  }

  function addExplainRows(pairs) {
    var box = document.createElement("div");
    box.className = "explain-rows";
    pairs.forEach(function (pair) {
      var label = document.createElement("span");
      label.textContent = pair[0];
      var value = document.createElement("strong");
      value.textContent = pair[1];
      box.appendChild(label);
      box.appendChild(value);
    });
    els.explainBody.appendChild(box);
  }

  function explainSvg(parts) {
    var wrap = document.createElement("div");
    wrap.className = "explain-plot";
    wrap.innerHTML = parts.join("");
    els.explainBody.appendChild(wrap);
  }

  var chartRange = { from: "", to: "", yMin: "", yMax: "" };
  function renderChartControls(report) {
    var all = report.logged;
    var bar = document.createElement("div");
    bar.className = "chart-controls";
    bar.innerHTML = '<label>From <input type="date" id="chartFrom"></label><label>To <input type="date" id="chartTo"></label>' +
      '<button type="button" id="chartExpand">⛶ Expand</button><button type="button" id="chartCog" aria-label="Chart settings">⚙️</button>' +
      (chartRange.from || chartRange.to || chartRange.yMin || chartRange.yMax ? '<button type="button" id="chartReset">Reset</button>' : '');
    els.explainBody.appendChild(bar);
    var from = bar.querySelector("#chartFrom"), to = bar.querySelector("#chartTo");
    var endIso = report.now.bounds ? report.now.bounds.end : all[all.length - 1].iso;
    from.min = all[0].iso; from.max = endIso; from.value = chartRange.from || all[0].iso;
    to.min = all[0].iso; to.max = endIso; to.value = chartRange.to || endIso;
    from.addEventListener("change", function () { chartRange.from = from.value; renderExplain(); });
    to.addEventListener("change", function () { chartRange.to = to.value; renderExplain(); });
    bar.querySelector("#chartExpand").addEventListener("click", function () { openChartOverlay(report); });
    bar.querySelector("#chartCog").addEventListener("click", function () { openChartOverlay(report, true); });
    var reset = bar.querySelector("#chartReset");
    if (reset) reset.addEventListener("click", function () { chartRange = { from: "", to: "", yMin: "", yMax: "" }; renderExplain(); });
    var legend = document.createElement("div");
    legend.className = "chart-legend";
    legend.innerHTML = '<span><i class="lg-goal"></i>Daily goal</span><span><i class="lg-finish"></i>' + formatSteps(report.now.target) + ' finish line</span>' +
      '<span><i class="lg-hit"></i>Hit goal</span><span><i class="lg-miss"></i>Missed</span><span><i class="lg-avg"></i>Yearly average</span>';
    els.explainBody.appendChild(legend);
  }


  function openChartOverlay(report, showSettings, chartIdx, title) {
    var old = document.getElementById("chartOverlay"); if (old) old.remove();
    var endIso = report.now.bounds ? report.now.bounds.end : "";
    var ov = document.createElement("div");
    ov.id = "chartOverlay"; ov.className = "chart-overlay";
    var svg = els.explainBody.querySelectorAll(".explain-plot svg")[chartIdx || 0];
    ov.innerHTML = '<div class="chart-overlay-head"><strong>' + (title || "Days you logged") + '</strong>' +
      '<span><button type="button" id="ovCog" aria-label="Chart settings">⚙️</button>' +
      '<button type="button" id="ovClose" aria-label="Close">✕ Close</button></span></div>' +
      '<div class="chart-settings" id="ovSettings"' + (showSettings ? "" : " hidden") + '>' +
      '<label>From <input type="date" id="ovFrom" max="' + endIso + '"></label>' +
      '<label>To <input type="date" id="ovTo" max="' + endIso + '"></label>' +
      '<label>Y min <input type="number" id="ovYMin" inputmode="numeric" placeholder="0"></label>' +
      '<label>Y max <input type="number" id="ovYMax" inputmode="numeric" placeholder="auto"></label>' +
      '<button type="button" id="ovApply">Apply</button><button type="button" id="ovReset">Reset</button></div>' +
      '<div class="chart-overlay-body">' + (svg ? svg.outerHTML : "") + '</div>' +
      '<p class="explain-note">White line = daily goal. Orange line = yearly average. Dashed = ' + formatSteps(report.now.target) + ' finish line.</p>' +
      '<button type="button" id="ovCloseBottom" class="chart-close-bottom">✕ Close expanded view</button>';
    document.body.appendChild(ov);
    ov.querySelector("#ovFrom").value = chartRange.from || report.logged[0].iso;
    ov.querySelector("#ovTo").value = chartRange.to || endIso;
    ov.querySelector("#ovYMin").value = chartRange.yMin;
    ov.querySelector("#ovYMax").value = chartRange.yMax;
    ov.querySelector("#ovClose").onclick = function () { ov.remove(); };
    ov.querySelector("#ovCloseBottom").onclick = function () { ov.remove(); };
    ov.querySelector("#ovCog").onclick = function () { var s = ov.querySelector("#ovSettings"); s.hidden = !s.hidden; };
    ov.querySelector("#ovApply").onclick = function () {
      chartRange.from = ov.querySelector("#ovFrom").value;
      chartRange.to = ov.querySelector("#ovTo").value;
      chartRange.yMin = ov.querySelector("#ovYMin").value;
      chartRange.yMax = ov.querySelector("#ovYMax").value;
      renderExplain(); openChartOverlay(C.planReport(activeInput()), true, chartIdx, title);
    };
    ov.querySelector("#ovReset").onclick = function () {
      chartRange = { from: "", to: "", yMin: "", yMax: "" };
      renderExplain(); openChartOverlay(C.planReport(activeInput()), true, chartIdx, title);
    };
  }

  function renderLoggedChart(report) {
    renderChartControls(report);
    var logged = report.logged.filter(function (d) {
      return (!chartRange.from || d.iso >= chartRange.from) && (!chartRange.to || d.iso <= chartRange.to);
    });
    if (!logged.length) { addExplainText("No logged days in that date range.", "explain-note"); return; }
    if (!logged.length) return;
    var target = report.now.target;
    var max = target > 0 ? target : 0;
    logged.forEach(function (day) {
      if (day.steps > max) max = day.steps;
      if (day.goal > max) max = day.goal;
    });
    var top = chartRange.yMax ? +chartRange.yMax : C.niceMax([max]);
    var yBottom = chartRange.yMin ? +chartRange.yMin : 0;
    var width = 360;
    var height = 214;
    var padL = 46;
    var padR = 8;
    var padT = 14;
    var padB = 26;
    var plotW = width - padL - padR;
    var plotH = height - padT - padB;
    function yOf(value) {
      return padT + plotH - ((value - yBottom) / (top - yBottom)) * plotH;
    }
    var n = logged.length;
    var gap = n > 18 ? 2 : 3;
    var barW = Math.max(2, (plotW - gap * (n - 1)) / n);
    var labelStep = n > 8 ? Math.ceil(n / 6) : 1;
    var multiMonth = logged[0].iso.slice(0, 7) !== logged[n - 1].iso.slice(0, 7);
    var parts = [];
    parts.push('<svg viewBox="0 0 ' + width + " " + height + '" role="img" aria-label="Each logged day against that day\'s target">');
    if (target > 0) {
      var ty = yOf(target);
      parts.push('<line x1="' + padL + '" y1="' + ty.toFixed(1) + '" x2="' + (width - padR) + '" y2="' + ty.toFixed(1) + '" stroke="rgba(255,255,255,0.4)" stroke-dasharray="3 4" stroke-width="1.5"/>');
      parts.push('<text x="' + (padL - 6) + '" y="' + (ty - 4).toFixed(1) + '" text-anchor="end" fill="#8e8e93" font-size="11">' + compactSteps(target) + "</text>");
    }
    parts.push('<text x="' + (padL - 6) + '" y="' + (padT + 4) + '" text-anchor="end" fill="#8e8e93" font-size="11">' + compactSteps(top) + "</text>");
    logged.forEach(function (day, i) {
      var x = padL + i * (barW + gap);
      var yStep = yOf(day.steps);
      var yBase = yOf(yBottom);
      var color = !(day.goal > 0) ? "#8e8e93" : (day.met ? "#30d158" : "#ff453a");
      parts.push('<rect x="' + x.toFixed(1) + '" y="' + yStep.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + Math.max(1, yBase - yStep).toFixed(1) + '" rx="2" fill="' + color + '"/>');
      if (day.goal > 0) {
        var gy = yOf(day.goal);
        parts.push('<line x1="' + (x - 1).toFixed(1) + '" y1="' + gy.toFixed(1) + '" x2="' + (x + barW + 1).toFixed(1) + '" y2="' + gy.toFixed(1) + '" stroke="#fff" stroke-width="2" stroke-linecap="round"/>');
      }
      if (i % labelStep === 0 || i === n - 1) {
        var date = C.parseISO(day.iso);
        var dayLabel = multiMonth ? (date.getMonth() + 1) + "/" + date.getDate() : String(date.getDate());
        var labelX = x + barW / 2;
        var labelAnchor = "middle";
        if (i === n - 1) {
          labelAnchor = "end";
          labelX = Math.min(width - 2, x + barW);
        } else if (i === 0) {
          labelAnchor = "start";
          labelX = x;
        }
        parts.push('<text x="' + labelX.toFixed(1) + '" y="' + (height - 8) + '" text-anchor="' + labelAnchor + '" fill="#8e8e93" font-size="10">' + dayLabel + "</text>");
      }
    });

    // Orange yearly-average line: cumulative average from period start to each logged day
    var baselineSteps = report.now.knownSteps - report.logged.reduce(function (s, d) { return s + d.steps; }, 0);
    var startMs = report.now.bounds ? C.parseISO(report.now.bounds.start).getTime() : C.parseISO(report.logged[0].iso).getTime();
    var cum = baselineSteps, avgPts = [], lastAvg = null, lastAvgDay = null;
    report.logged.forEach(function (day) {
      cum += day.steps;
      var days = Math.round((C.parseISO(day.iso).getTime() - startMs) / 86400000) + 1;
      var avg = days > 0 ? cum / days : 0;
      var idx = logged.indexOf(day);
      if (idx >= 0) {
        var ax = padL + idx * (barW + gap) + barW / 2;
        avgPts.push(ax.toFixed(1) + "," + yOf(avg).toFixed(1));
        parts.push('<circle cx="' + ax.toFixed(1) + '" cy="' + yOf(avg).toFixed(1) + '" r="3" fill="#ff7a1a" stroke="#111" stroke-width="1"/>');
        lastAvg = avg; lastAvgDay = day;
      }
    });
    if (avgPts.length > 1) parts.splice(parts.length - avgPts.length, 0, '<polyline points="' + avgPts.join(" ") + '" fill="none" stroke="#ff7a1a" stroke-width="2.5" stroke-linejoin="round"/>');
    if (lastAvg != null) {
      var lx = padL + (n - 1) * (barW + gap) + barW / 2, ly = yOf(lastAvg);
      var ld = C.parseISO(lastAvgDay.iso);
      var label = (ld.getMonth() + 1) + "/" + ld.getDate() + " avg " + formatSteps(Math.round(lastAvg));
      var bw = label.length * 6.2 + 14, bx = Math.max(padL, Math.min(width - padR - bw, lx - bw + 10)), by = Math.max(2, ly - 34);
      parts.push('<rect x="' + bx.toFixed(1) + '" y="' + by.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="20" rx="10" fill="#ff7a1a"/>');
      parts.push('<text x="' + (bx + bw / 2).toFixed(1) + '" y="' + (by + 14).toFixed(1) + '" text-anchor="middle" fill="#fff" font-size="11" font-weight="700">' + label + "</text>");
    }
    parts.push("</svg>");
    explainSvg(parts);
    var first = C.parseISO(logged[0].iso);
    var last = C.parseISO(logged[n - 1].iso);
    var when = MONTHS_SHORT[first.getMonth()];
    if (last.getMonth() !== first.getMonth() || last.getFullYear() !== first.getFullYear()) {
      when += "–" + MONTHS_SHORT[last.getMonth()];
    }
    var caption = "Each bar is a day you logged (" + when + "). The white line across each bar is that day’s daily goal.";
    if (report.bare.paceSteps > target) {
      caption += " The tick sits above the dashed line because the days before " + pretty(report.now.asOf) + " were short.";
    }
    addExplainText(caption, "explain-note");
  }

  function renderRemainingChart(report) {
    var now = report.now;
    var endIso = now.bounds ? now.bounds.end : report.logged[report.logged.length - 1].iso;
    var counted = now.knownSteps - report.logged.reduce(function (s, d) { return s + d.steps; }, 0);
    var points = [{ iso: report.logged[0].iso, label: "Start", remaining: Math.max(0, now.targetTotal - counted) }];
    report.logged.forEach(function (day) {
      counted += day.steps;
      var date = C.parseISO(day.iso);
      points.push({ iso: day.iso, label: (date.getMonth() + 1) + "/" + date.getDate(), remaining: Math.max(0, now.targetTotal - counted) });
    });
    if (points.length < 2) return;
    var goal = now.paceSteps != null ? now.paceSteps : now.target;
    var fromIso = chartRange.from || points[0].iso;
    var toIso = chartRange.to || endIso;
    if (toIso > endIso) toIso = endIso;
    var t0 = C.parseISO(fromIso).getTime(), t1 = C.parseISO(toIso).getTime();
    if (t1 <= t0) t1 = t0 + 86400000;
    var shown = points.filter(function (p) { return p.iso >= fromIso && p.iso <= toIso; });
    if (!shown.length) shown = points.slice(-1);
    var lastP = points[points.length - 1];
    var yMax = chartRange.yMax ? +chartRange.yMax : Math.ceil((points[0].remaining * 1.05) / 100000) * 100000;
    var yMin = chartRange.yMin ? +chartRange.yMin : 0;
    var width = 360, height = 200, padL = 52, padR = 14, padT = 20, padB = 28;
    var plotW = width - padL - padR, plotH = height - padT - padB;
    function xOf(iso) { return padL + plotW * (C.parseISO(iso).getTime() - t0) / (t1 - t0); }
    function yOf(v) { return padT + plotH - ((v - yMin) / (yMax - yMin)) * plotH; }
    var coords = shown.map(function (p) { return xOf(p.iso).toFixed(1) + "," + yOf(p.remaining).toFixed(1); });
    var endDate = C.parseISO(endIso);
    var endLabel = (endDate.getMonth() + 1) + "/" + endDate.getDate();
    var parts = [];
    parts.push('<svg viewBox="0 0 ' + width + " " + height + '" role="img" aria-label="Steps remaining, run rate to zero by ' + endLabel + '">');
    parts.push('<text x="' + (padL - 6) + '" y="' + (padT + 4) + '" text-anchor="end" fill="#8e8e93" font-size="11">' + compactSteps(Math.round(yMax)) + "</text>");
    parts.push('<text x="' + (padL - 6) + '" y="' + (padT + plotH).toFixed(1) + '" text-anchor="end" fill="#8e8e93" font-size="11">' + compactSteps(Math.round(yMin)) + "</text>");
    parts.push('<line x1="' + padL + '" y1="' + yOf(0).toFixed(1) + '" x2="' + (padL + plotW) + '" y2="' + yOf(0).toFixed(1) + '" stroke="rgba(255,255,255,0.25)"/>');
    if (coords.length > 1) parts.push('<polyline points="' + coords.join(" ") + '" fill="none" stroke="#ff7a1a" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>');
    // dotted run-rate: from last actual point down to 0 at period end (Dec 31)
    if (toIso >= endIso && lastP.iso < endIso) {
      parts.push('<line x1="' + xOf(lastP.iso).toFixed(1) + '" y1="' + yOf(lastP.remaining).toFixed(1) + '" x2="' + xOf(endIso).toFixed(1) + '" y2="' + yOf(0).toFixed(1) + '" stroke="#fff" stroke-dasharray="2 5" stroke-width="2.5" stroke-linecap="round"/>');
      parts.push('<circle cx="' + xOf(endIso).toFixed(1) + '" cy="' + yOf(0).toFixed(1) + '" r="4" fill="#30d158"/>');
      var midX = (xOf(lastP.iso) + xOf(endIso)) / 2, midY = (yOf(lastP.remaining) + yOf(0)) / 2;
      parts.push('<text x="' + midX.toFixed(1) + '" y="' + (midY - 8).toFixed(1) + '" text-anchor="middle" fill="#fff" font-size="11" font-weight="700">run rate ' + compactSteps(goal) + '/day</text>');
    }
    shown.forEach(function (p, i) {
      parts.push('<circle cx="' + xOf(p.iso).toFixed(1) + '" cy="' + yOf(p.remaining).toFixed(1) + '" r="3.5" fill="#ff7a1a"/>');
    });
    parts.push('<circle cx="' + xOf(lastP.iso).toFixed(1) + '" cy="' + yOf(lastP.remaining).toFixed(1) + '" r="4.5" fill="#30d158"/>');
    parts.push('<text x="' + xOf(lastP.iso).toFixed(1) + '" y="' + (yOf(lastP.remaining) - 10).toFixed(1) + '" text-anchor="middle" fill="#30d158" font-size="12" font-weight="700">' + formatSteps(Math.round(lastP.remaining)) + " left</text>");
    // x labels: from, last actual, end
    [[fromIso, "start"], [lastP.iso, "middle"], [toIso, "end"]].forEach(function (pair) {
      var d = C.parseISO(pair[0]);
      parts.push('<text x="' + xOf(pair[0]).toFixed(1) + '" y="' + (height - 8) + '" text-anchor="' + pair[1] + '" fill="#8e8e93" font-size="10">' + (d.getMonth() + 1) + "/" + d.getDate() + "</text>");
    });
    parts.push("</svg>");
    var zoomBar = document.createElement("div");
    zoomBar.className = "chart-controls";
    zoomBar.innerHTML = '<button type="button" id="remainExpand">⛶ Zoom</button><button type="button" id="remainCog" aria-label="Chart settings">⚙️</button>';
    els.explainBody.appendChild(zoomBar);
    zoomBar.querySelector("#remainExpand").onclick = function () { openChartOverlay(report, false, 1, "Steps remaining"); };
    zoomBar.querySelector("#remainCog").onclick = function () { openChartOverlay(report, true, 1, "Steps remaining"); };
    explainSvg(parts);
    addExplainText("Orange is steps remaining; each logged day removes its steps. The dotted line is the run rate you need — " + formatSteps(goal) + " a day — to reach 0 by " + endLabel + ".", "explain-note");
  }

  function renderExplain() {
    if (!els.explainBody) return;
    els.explainBody.replaceChildren();
    var report = C.planReport(activeInput());
    var now = report.now;
    var bare = report.bare;
    var noun = periodNoun(now.period);
    var finishName = noun === "year" ? "the year" : "this " + noun;
    if (!now.bounds || now.status === "need-target") {
      addExplainText("Set a daily target in Settings. This is the check that the finish line and the daily target are using the same math.");
      return;
    }
    if (!now.covered || now.baseline == null) {
      addExplainText("Enter your average through " + pretty(now.asOf) + ". Blank days up to that date use it. The target for the days after that comes from whatever is still missing.");
      return;
    }
    addExplainText(formatSteps(now.target) + " a day for " + now.totalDays + " days is " + formatSteps(now.targetTotal) + " steps. That is the finish line for " + finishName + ".");
    if (now.baseline < now.target) {
      addExplainText("Through " + pretty(now.asOf) + ", a day you leave blank counts as " + formatSteps(now.baseline) + ". That is " + formatSteps(now.target - now.baseline) + " a day under " + formatSteps(now.target) + ", so every later day has to be higher than " + formatSteps(now.target) + ".");
    } else if (now.baseline > now.target) {
      addExplainText("Through " + pretty(now.asOf) + ", a day you leave blank counts as " + formatSteps(now.baseline) + ". That is already " + formatSteps(now.baseline - now.target) + " a day over " + formatSteps(now.target) + ", so later days can be lower.");
    } else {
      addExplainText("Through " + pretty(now.asOf) + ", a day you leave blank counts as " + formatSteps(now.baseline) + ". That already matches the finish line.");
    }
    if (bare.openCount > 0 && bare.paceSteps != null) {
      addExplainText("Before any day was logged, the " + bare.openCount + " days after " + pretty(now.asOf) + " had to average " + formatSteps(bare.paceSteps) + ". Logging a day swaps that plan for the real number. Beat the day’s target and the number left goes down. Miss it and the number left goes up.");
    }

    var rows = [
      ["Finish line", formatSteps(now.targetTotal)],
      ["Counted so far", formatSteps(now.knownSteps)],
    ];
    if (now.openCount > 0 && now.status !== "ahead" && now.gapSteps > 0) {
      rows.push(["Still to walk", formatSteps(now.gapSteps)]);
      rows.push(["Days left", String(now.openCount)]);
      rows.push(["Each open day", formatSteps(now.paceSteps)]);
    } else if (now.status === "ahead") {
      rows.push(["Still to walk", "0"]);
      rows.push(["Days left", String(now.openCount)]);
      rows.push(["Each open day", "0"]);
    } else if (now.totalDays) {
      rows.push(["Finished average", formatSteps(Math.round(now.knownSteps / now.totalDays))]);
    }
    addExplainRows(rows);

    var blankSteps = now.baseline * now.unloggedElapsed;
    var loggedSteps = report.loggedElapsedSteps + report.loggedAfterSteps;
    if (Math.abs(blankSteps + loggedSteps - now.knownSteps) < 0.5) {
      var equation = formatSteps(now.baseline) + " × " + now.unloggedElapsed + " blank days";
      if (loggedSteps) equation += " + " + formatSteps(loggedSteps) + " logged";
      equation += " = " + formatSteps(now.knownSteps) + ".";
      addExplainText(equation, "explain-note");
    }
    if (now.openCount > 0 && now.paceSteps != null && now.gap > 0.5) {
      var exact = now.gap / now.openCount;
      var divide = formatSteps(now.gapSteps) + " ÷ " + now.openCount + " days = " + formatSteps(now.paceSteps);
      if (now.paceSteps > exact + 0.01) divide += ", rounded up so the finish line is not short";
      addExplainText(divide + ".", "explain-note");
    }

    var story = todayStory();
    if (story.inPeriod && story.goal > 0 && story.steps != null && now.paceSteps != null && now.paceSteps !== story.goal && now.openCount > 0) {
      addExplainText("Today’s target is " + formatSteps(story.goal) + ". That was set before today’s steps. After today’s " + formatSteps(story.steps) + ", each day still open needs " + formatSteps(now.paceSteps) + ".");
    }

    if (!report.logged.length) {
      addExplainText(bare.paceSteps != null
        ? "No days are logged yet, so each open day still needs " + formatSteps(bare.paceSteps) + "."
        : "No days are logged yet.");
    } else {
      addExplainHeading("Days you logged");
      renderLoggedChart(report);
      if (report.logged.length >= 1 && bare.paceSteps != null) {
        addExplainHeading("Steps remaining to average " + formatSteps(now.target) + " a day this " + noun);
        renderRemainingChart(report);
      }
      var loggedCount = report.logged.length + (report.logged.length === 1 ? " day" : " days");
      var scoreParts = [];
      if (report.beat) scoreParts.push(report.beat + " hit the target");
      if (report.miss) scoreParts.push(report.miss + " missed");
      var score = "You have logged " + loggedCount + ".";
      if (scoreParts.length) score += " " + scoreParts.join(" and ") + ".";
      addExplainText(score);
      if (now.openCount > 0 && now.paceSteps != null && bare.paceSteps != null) {
        var delta = now.paceSteps - bare.paceSteps;
        if (now.status === "ahead" || now.paceSteps === 0) {
          addExplainText("The " + formatSteps(now.target) + " finish line is already locked in, even if every open day is 0.");
        } else if (delta > 0) {
          addExplainText("Open days now need " + formatSteps(now.paceSteps) + ". That is " + formatSteps(delta) + " more than the original " + formatSteps(bare.paceSteps) + ", so the misses still outweigh the days you hit.");
        } else if (delta < 0) {
          addExplainText("Open days now need " + formatSteps(now.paceSteps) + ". That is " + formatSteps(-delta) + " less than the original " + formatSteps(bare.paceSteps) + ", so you are ahead of the plan.");
        } else {
          addExplainText("Open days still need " + formatSteps(now.paceSteps) + ", the same as the original plan.");
        }
      } else if (now.totalDays && now.openCount === 0) {
        addExplainText("Every day is logged. " + finishName.charAt(0).toUpperCase() + finishName.slice(1) + " averaged " + formatSteps(Math.round(now.knownSteps / now.totalDays)) + ".");
      }
    }
    if (report.outside) {
      addExplainText(report.outside + (report.outside === 1 ? " logged day is" : " logged days are") + " outside this " + noun + ", so " + (report.outside === 1 ? "it is" : "they are") + " not in this math.", "explain-note");
    }
  }

  function render() {
    var result = C.compute(activeInput());
    renderPeriods();
    renderToday(result);
    renderHero(result);
    renderStats(result);
    renderExplain();
    renderCalendar(result);
    if (els.dayDialog.open && editingISO) renderStory();
  }

  function setError(node, message) {
    node.hidden = !message;
    node.textContent = message || "";
  }

  function readStepsField(value) {
    var trimmed = String(value || "").trim();
    if (!trimmed) return { empty: true, steps: null };
    var steps = C.cleanSteps(trimmed);
    if (steps == null) return { empty: false, steps: null, error: "Use a whole number from 0 to 250,000." };
    return { empty: false, steps: steps };
  }

  function commitSettings() {
    var date = els.asOfInput.value;
    if (!C.isRealISO(date)) {
      setError(els.settingsError, "Choose a real date.");
      return false;
    }
    var baseline = readStepsField(els.baselineInput.value);
    var target = readStepsField(els.targetInput.value);
    if (baseline.error || target.error) {
      setError(els.settingsError, baseline.error || target.error);
      return false;
    }
    state.asOf = date;
    state.baselines[state.period] = baseline.empty ? null : baseline.steps;
    state.targets[state.period] = target.empty ? null : target.steps;
    if (state.calMonth !== date.slice(0, 7) && !editingISO) {
      /* Keep the calendar where they left it. */
    }
    setError(els.settingsError, "");
    save();
    render();
    return true;
  }

  function fillSettings() {
    els.asOfInput.value = state.asOf;
    els.baselineInput.value = state.baselines[state.period] == null ? "" : String(state.baselines[state.period]);
    els.targetInput.value = state.targets[state.period] == null ? "" : String(state.targets[state.period]);
    setError(els.settingsError, "");
    renderPeriods();
  }

  function openSettings() {
    fillSettings();
    if (!els.settingsDialog.open) els.settingsDialog.showModal();
  }

  function setPeriod(period) {
    if (period === state.period) return;
    if (els.settingsDialog.open && !commitSettings()) return;
    state.period = period;
    save();
    render();
    if (els.settingsDialog.open) fillSettings();
  }

  function openDay(iso) {
    editingISO = iso;
    els.daySteps.value = Object.prototype.hasOwnProperty.call(state.days, iso) ? String(state.days[iso]) : "";
    setError(els.dayError, "");
    if (!els.dayDialog.open) els.dayDialog.showModal();
    renderStory();
    if (!els.daySteps.value) els.daySteps.focus();
  }

  function commitDay() {
    if (!editingISO) return true;
    clearTimeout(liveTimer);
    var read = readStepsField(els.daySteps.value);
    if (read.error) {
      setError(els.dayError, read.error);
      return false;
    }
    setError(els.dayError, "");
    dirtyDay = false;
    if (read.empty) dropSteps(editingISO);
    else putSteps(editingISO, read.steps, true);
    save();
    return true;
  }

  function closeDay() {
    if (!commitDay()) return;
    editingISO = null;
    if (els.dayDialog.open) els.dayDialog.close();
    render();
  }

  function saveToday(event) {
    event.preventDefault();
    clearTimeout(liveTimer);
    var today = todayISO();
    var read = readStepsField(els.todaySteps.value);
    if (read.error) {
      setError(els.todayError, read.error);
      return;
    }
    setError(els.todayError, "");
    dirtyToday = false;
    if (read.empty) dropSteps(today);
    else putSteps(today, read.steps, true);
    if (today.slice(0, 7) !== state.calMonth) state.calMonth = today.slice(0, 7);
    save();
    render();
  }

  function saveDay(event) {
    event.preventDefault();
    if (!commitDay()) return;
    els.daySteps.blur();
    render();
  }

  function clearDay() {
    if (!editingISO) return;
    clearTimeout(liveTimer);
    els.daySteps.value = "";
    dirtyDay = false;
    dropSteps(editingISO);
    setError(els.dayError, "");
    save();
    render();
  }

  function shiftMonth(delta) {
    var date = C.parseISO(state.calMonth + "-01");
    var next = new Date(date.getFullYear(), date.getMonth() + delta, 1);
    state.calMonth = C.formatISO(next).slice(0, 7);
    save();
    render();
  }

  function toast(message) {
    if (!els.toast) return;
    els.toast.hidden = false;
    els.toast.textContent = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      els.toast.hidden = true;
    }, 2400);
  }

  function exportJson() {
    if (els.settingsDialog.open && !commitSettings()) return;
    var payload = {
      format: EXPORT_FORMAT,
      exportedAt: new Date().toISOString(),
      data: state,
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = "steps-" + todayISO() + ".json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast("Exported steps");
  }

  function importJson(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onerror = function () { toast("Could not read that file"); };
    reader.onload = function () {
      try {
        var parsed = JSON.parse(reader.result);
        var slice = parsed;
        if (typeof AppsBackup !== "undefined" && AppsBackup.isUnifiedBackup(parsed)) {
          slice = AppsBackup.getAppSlice(parsed, APP_ID);
          if (!slice) {
            toast("No Steps data in that file");
            return;
          }
        } else if (parsed && parsed.format === EXPORT_FORMAT && parsed.data) {
          slice = parsed.data;
        }
        state = sanitize(slice);
        replaceAll = true;
        save();
        fillSettings();
        render();
        toast("Imported steps");
      } catch (e) {
        toast("That file is not a Steps backup");
      } finally {
        els.importFile.value = "";
      }
    };
    reader.readAsText(file);
  }

  function cacheEls() {
    [
      "headerSub", "settingsBtn", "todayCard", "todayDate", "todayForm", "todaySteps",
      "todaySave", "todayError", "todayMeter", "todayFill", "todayStatus",
      "heroKicker", "heroNum", "heroSub", "avgNum", "avgSub", "meter", "meterNow",
      "meterGoal", "meterFill", "sentence", "statTarget", "statLeft", "statGap",
      "statLogged", "calTitle", "calGrid",
      "legend", "prevMonth", "nextMonth", "explainBody", "settingsDialog", "settingsForm",
      "settingsDone", "asOfInput", "useToday", "settingsPeriod", "weekHint",
      "baselineLabel", "baselineInput", "baselineHint", "targetLabel", "targetInput",
      "settingsError", "exportBtn", "importFile", "dayDialog", "dayForm",
      "storyWeekday", "storyDate", "gauge", "storyResult", "storyVersus", "storyKicker", "storyPace",
      "storyLine", "dayCancel", "daySteps", "dayError", "dayClear", "toast",
    ].forEach(function (id) {
      els[id] = document.getElementById(id);
    });
  }

  function wire() {
    els.settingsBtn.addEventListener("click", openSettings);
    els.todayForm.addEventListener("submit", saveToday);
    els.todaySteps.addEventListener("input", function () {
      dirtyToday = true;
      scheduleLive();
    });
    els.todaySteps.addEventListener("blur", function () {
      clearTimeout(liveTimer);
      if (flushShown("done")) render();
    });
    els.settingsDone.addEventListener("click", function () {
      if (commitSettings()) els.settingsDialog.close();
    });
    els.settingsForm.addEventListener("submit", function (event) {
      event.preventDefault();
      if (commitSettings()) els.settingsDialog.close();
    });
    els.asOfInput.addEventListener("change", commitSettings);
    els.baselineInput.addEventListener("change", commitSettings);
    els.targetInput.addEventListener("change", commitSettings);
    els.useToday.addEventListener("click", function () {
      els.asOfInput.value = todayISO();
      commitSettings();
    });
    document.querySelectorAll(".segment").forEach(function (segment) {
      segment.addEventListener("click", function (event) {
        var button = event.target.closest("[data-period]");
        if (!button || !segment.contains(button)) return;
        setPeriod(button.getAttribute("data-period"));
      });
    });
    els.prevMonth.addEventListener("click", function () { shiftMonth(-1); });
    els.nextMonth.addEventListener("click", function () { shiftMonth(1); });
    els.calGrid.addEventListener("click", function (event) {
      var button = event.target.closest("button[data-date]");
      if (!button) return;
      openDay(button.getAttribute("data-date"));
    });
    els.dayForm.addEventListener("submit", saveDay);
    els.gauge.addEventListener("click", function () {
      els.daySteps.focus();
      els.daySteps.select();
    });
    els.daySteps.addEventListener("input", function () {
      dirtyDay = true;
      scheduleLive();
      renderStory();
    });
    els.daySteps.addEventListener("focus", renderStory);
    els.daySteps.addEventListener("blur", function () {
      clearTimeout(liveTimer);
      if (flushShown("done")) render();
      else renderStory();
    });
    els.dayCancel.addEventListener("click", closeDay);
    els.dayClear.addEventListener("click", clearDay);
    els.exportBtn.addEventListener("click", exportJson);
    els.importFile.addEventListener("change", function () {
      importJson(els.importFile.files && els.importFile.files[0]);
    });
    els.settingsDialog.addEventListener("click", function (event) {
      if (event.target !== els.settingsDialog) return;
      if (commitSettings()) els.settingsDialog.close();
    });
    els.settingsDialog.addEventListener("cancel", function (event) {
      if (!commitSettings()) event.preventDefault();
    });
    els.dayDialog.addEventListener("click", function (event) {
      if (event.target === els.dayDialog) closeDay();
    });
    els.dayDialog.addEventListener("cancel", function (event) {
      if (!commitDay()) event.preventDefault();
      else editingISO = null;
    });
    els.dayDialog.addEventListener("close", function () {
      els.dayDialog.classList.remove("met");
      if (!editingISO) render();
    });
  }

  function init() {
    state = load();
    cacheEls();
    wire();
    window.addEventListener("pagehide", flushHidden);
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") flushHidden();
    });
    if (storageBlocked) toast("Saved steps could not be read, so they were left untouched");
    render();
  }

  init();
})();
