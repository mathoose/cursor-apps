/* Habit layouts for Style Lab. Names and numbers come only from habit-sample.json. */
(function (global) {
  var START = "2026-09-01";
  var END = "2026-12-11";
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  var DATA = null;
  var STATS = null;
  var failed = false;
  var waiters = [];
  var hui = {
    cat: "All",
    tab: "pinned",
    habit: "h01",
    pane: "list",
    sort: "pct",
    dir: "desc",
    stack: "trends",
    day: "2026-12-11",
    open: {},
    all: false,
    pageTab: "pinned"
  };
  var pageHost = null;

  function parseDay(iso) {
    var p = iso.split("-");
    return Date.UTC(+p[0], +p[1] - 1, +p[2]);
  }
  function fmtDay(ms) {
    var d = new Date(ms);
    var m = d.getUTCMonth() + 1;
    var day = d.getUTCDate();
    return d.getUTCFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (day < 10 ? "0" : "") + day;
  }
  function shortDay(iso) {
    var p = iso.split("-");
    return MONTHS[+p[1] - 1] + " " + (+p[2]);
  }
  function monthKey(iso) { return iso.slice(0, 7); }
  function monthLabel(key) {
    var p = key.split("-");
    return MONTHS[+p[1] - 1];
  }
  function weekStart(iso) {
    var ms = parseDay(iso);
    var dow = new Date(ms).getUTCDay();
    var delta = (dow + 6) % 7;
    return fmtDay(ms - delta * 86400000);
  }
  function addDays(iso, n) { return fmtDay(parseDay(iso) + n * 86400000); }

  function isDone(habit, value) {
    if (value == null || value === "") return false;
    if (habit.type === "yesno") return Number(value) === 1;
    return Number(value) > 0;
  }

  function fmtNum(n) {
    n = Number(n);
    if (!isFinite(n)) return "—";
    var abs = Math.abs(n);
    if (abs >= 1000) return Math.round(n).toLocaleString("en-US");
    if (Math.abs(n - Math.round(n)) < 0.001) return String(Math.round(n));
    return (Math.round(n * 10) / 10).toFixed(1);
  }

  function fmtDuration(sec) {
    sec = Math.round(Number(sec) || 0);
    var sign = sec < 0 ? "-" : "";
    sec = Math.abs(sec);
    var h = Math.floor(sec / 3600);
    var m = Math.round((sec % 3600) / 60);
    if (m === 60) { h += 1; m = 0; }
    return sign + h + "h " + (m < 10 ? "0" : "") + m + "m";
  }

  function fmtValue(habit, value) {
    if (value == null || value === "") return "—";
    if (habit.type === "yesno") return Number(value) === 1 ? "Yes" : "No";
    if (habit.type === "time") return fmtDuration(value);
    if (habit.id === "h32") return Number(value).toFixed(1);
    return fmtNum(value);
  }

  function compute(data) {
    var dates = [];
    var ms = parseDay(START);
    var end = parseDay(END);
    while (ms <= end) {
      dates.push(fmtDay(ms));
      ms += 86400000;
    }
    var catLabel = {};
    data.categories.forEach(function (cat) { catLabel[cat.id] = cat.label; });
    var dayRoll = {};
    dates.forEach(function (day) { dayRoll[day] = { logged: 0, done: 0 }; });

    var habits = data.habits.map(function (habit) {
      var book = data.days[habit.id] || {};
      var keys = Object.keys(book).filter(function (day) { return day >= START && day <= END; }).sort();
      var done = 0;
      var series = [];
      var points = [];
      keys.forEach(function (day) {
        var value = book[day];
        var ok = isDone(habit, value);
        if (ok) done += 1;
        series.push(Number(value));
        points.push({ day: day, value: Number(value) });
        if (dayRoll[day]) {
          dayRoll[day].logged += 1;
          if (ok) dayRoll[day].done += 1;
        }
      });
      var latest = keys.length ? keys[keys.length - 1] : "";
      var lastValue = latest ? book[latest] : null;
      var streak = 0;
      if (latest && isDone(habit, lastValue)) {
        var cursor = parseDay(latest);
        while (cursor >= parseDay(START)) {
          var key = fmtDay(cursor);
          var value = book[key];
          if (value == null || !isDone(habit, value)) break;
          streak += 1;
          cursor -= 86400000;
        }
      }
      var sum = 0;
      points.forEach(function (point) { sum += point.value; });
      return {
        id: habit.id,
        name: habit.name,
        type: habit.type,
        category: habit.category,
        catLabel: catLabel[habit.category] || habit.category,
        color: habit.color || "",
        pinned: !!habit.pinned,
        logged: keys.length,
        done: done,
        pct: keys.length ? Math.round(100 * done / keys.length) : 0,
        streak: streak,
        latest: latest,
        lastValue: lastValue,
        lastLabel: fmtValue(habit, lastValue),
        series: series,
        points: points,
        sum: sum
      };
    });

    var byId = {};
    habits.forEach(function (habit) { byId[habit.id] = habit; });

    var categories = data.categories.map(function (cat) {
      var mine = habits.filter(function (habit) { return habit.category === cat.id; });
      var logged = 0;
      var done = 0;
      mine.forEach(function (habit) { logged += habit.logged; done += habit.done; });
      return {
        id: cat.id,
        label: cat.label,
        habits: mine,
        logged: logged,
        done: done,
        pct: logged ? Math.round(100 * done / logged) : 0
      };
    }).filter(function (cat) { return cat.habits.length; });

    function metric(id) {
      var habit = byId[id];
      var points = habit.points.slice();
      var best = null;
      var worst = null;
      points.forEach(function (point) {
        if (!best || point.value > best.value) best = point;
        if (!worst || point.value < worst.value) worst = point;
      });
      var weeks = {};
      var months = {};
      points.forEach(function (point) {
        var wk = weekStart(point.day);
        var mo = monthKey(point.day);
        if (!weeks[wk]) weeks[wk] = { start: wk, sum: 0, n: 0 };
        if (!months[mo]) months[mo] = { key: mo, sum: 0, n: 0 };
        weeks[wk].sum += point.value;
        weeks[wk].n += 1;
        months[mo].sum += point.value;
        months[mo].n += 1;
      });
      var weekList = Object.keys(weeks).sort().map(function (key) { return weeks[key]; });
      var monthList = ["2026-09", "2026-10", "2026-11", "2026-12"].map(function (key) {
        return months[key] || { key: key, sum: null, n: 0 };
      });
      var fullWeeks = weekList.filter(function (row) { return row.n >= 4; });
      var lastWeek = fullWeeks.length ? fullWeeks[fullWeeks.length - 1] : (weekList[weekList.length - 1] || null);
      var prevWeek = fullWeeks.length > 1 ? fullWeeks[fullWeeks.length - 2] : null;
      return {
        habit: habit,
        points: points,
        series: habit.series,
        best: best,
        worst: worst,
        weeks: weekList,
        months: monthList,
        lastWeek: lastWeek,
        prevWeek: prevWeek,
        avg: points.length ? points.reduce(function (sum, point) { return sum + point.value; }, 0) / points.length : null
      };
    }

    var steps = metric("h01");
    var sleepScore = metric("h28");
    var sleepLen = metric("h29");
    var weight = metric("h32");
    var water = metric("h26");

    var workouts = habits.filter(function (habit) {
      return habit.category === "fitness" && habit.type === "counter";
    }).map(function (habit) {
      return { habit: habit, total: habit.sum, sessions: habit.logged };
    }).sort(function (a, b) { return b.total - a.total; });
    var workoutTotal = workouts.reduce(function (sum, row) { return sum + row.total; }, 0);

    var loggedDays = dates.filter(function (day) { return dayRoll[day].logged > 0; });
    var bestDay = null;
    var worstDay = null;
    loggedDays.forEach(function (day) {
      var roll = dayRoll[day];
      var ratio = roll.done / roll.logged;
      if (!bestDay || roll.done > bestDay.done || (roll.done === bestDay.done && ratio > bestDay.ratio)) {
        bestDay = { day: day, done: roll.done, logged: roll.logged, ratio: ratio };
      }
      if (roll.logged >= 4) {
        if (!worstDay || ratio < worstDay.ratio || (ratio === worstDay.ratio && roll.done < worstDay.done)) {
          worstDay = { day: day, done: roll.done, logged: roll.logged, ratio: ratio };
        }
      }
    });

    var weekdays = [0, 1, 2, 3, 4, 5, 6].map(function (index) {
      return { label: DOW[index], logged: 0, done: 0, pct: 0 };
    });
    dates.forEach(function (day) {
      var dow = new Date(parseDay(day)).getUTCDay();
      var index = (dow + 6) % 7;
      weekdays[index].logged += dayRoll[day].logged;
      weekdays[index].done += dayRoll[day].done;
    });
    weekdays.forEach(function (row) {
      row.pct = row.logged ? Math.round(100 * row.done / row.logged) : 0;
    });

    var logged = 0;
    var done = 0;
    habits.forEach(function (habit) { logged += habit.logged; done += habit.done; });
    var longest = habits.slice().sort(function (a, b) { return b.streak - a.streak; })[0];

    var recent = [];
    var cursor = END;
    while (recent.length < 21 && cursor >= START) {
      recent.push(cursor);
      cursor = addDays(cursor, -1);
    }
    recent.reverse();

    return {
      dates: dates,
      habits: habits,
      byId: byId,
      categories: categories,
      dayRoll: dayRoll,
      steps: steps,
      sleepScore: sleepScore,
      sleepLen: sleepLen,
      weight: weight,
      water: water,
      workouts: workouts,
      workoutTotal: workoutTotal,
      bestDay: bestDay,
      worstDay: worstDay,
      weekdays: weekdays,
      overall: {
        habits: habits.length,
        logged: logged,
        done: done,
        pct: logged ? Math.round(100 * done / logged) : 0,
        days: dates.length
      },
      longest: longest,
      pinned: habits.filter(function (habit) { return habit.pinned; }),
      recent: recent
    };
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }
  function svg(name, attrs) {
    var node = document.createElementNS("http://www.w3.org/2000/svg", name);
    Object.keys(attrs || {}).forEach(function (key) { node.setAttribute(key, attrs[key]); });
    return node;
  }
  function repaint() {
    if (pageHost) {
      pageHost.textContent = "";
      drawPage(pageHost);
      return;
    }
    if (global.StyleLayouts) global.StyleLayouts.refresh();
  }
  function ink() { return "var(--accent)"; }

  function spark(values, w, h, color) {
    var node = svg("svg", { viewBox: "0 0 " + w + " " + h, width: "100%", height: String(h), preserveAspectRatio: "none", "aria-hidden": "true" });
    if (!values.length) return node;
    var min = Math.min.apply(null, values);
    var max = Math.max.apply(null, values);
    var span = max - min || 1;
    var d = values.map(function (value, i) {
      var x = values.length === 1 ? w / 2 : (i / (values.length - 1)) * (w - 2) + 1;
      var y = (h - 1.5) - ((value - min) / span) * (h - 3);
      return (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
    }).join(" ");
    node.appendChild(svg("path", { d: d, fill: "none", stroke: color || ink(), "stroke-width": "1.6", "stroke-linejoin": "round", "stroke-linecap": "round" }));
    return node;
  }

  function lineChart(points, w, h, color, fmt) {
    var node = svg("svg", { viewBox: "0 0 " + w + " " + h, width: "100%", height: String(h), class: "h-line", "aria-hidden": "true" });
    if (!points.length) return node;
    var min = Math.min.apply(null, points.map(function (p) { return p.value; }));
    var max = Math.max.apply(null, points.map(function (p) { return p.value; }));
    var span = max - min || 1;
    var top = 8;
    var bottom = h - 16;
    var d = points.map(function (point, i) {
      var x = points.length === 1 ? w / 2 : (i / (points.length - 1)) * (w - 8) + 4;
      var y = bottom - ((point.value - min) / span) * (bottom - top);
      return (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
    }).join(" ");
    node.appendChild(svg("path", { d: d, fill: "none", stroke: color || ink(), "stroke-width": "1.7", "stroke-linejoin": "round", "stroke-linecap": "round" }));
    return node;
  }

  function bars(rows, fmt) {
    var wrap = el("div", "h-bars");
    var max = 0;
    rows.forEach(function (row) { if (row.value != null && row.value > max) max = row.value; });
    rows.forEach(function (row) {
      var line = el("div", "h-bar");
      line.appendChild(el("span", null, row.label));
      var track = el("i", "h-track");
      var fill = el("b");
      if (row.value == null || !max) {
        line.appendChild(el("em", null, "no log"));
        wrap.appendChild(line);
        return;
      }
      fill.style.width = Math.max(2, Math.round(100 * row.value / max)) + "%";
      if (row.color) fill.style.background = row.color;
      track.appendChild(fill);
      line.appendChild(track);
      line.appendChild(el("em", null, fmt(row.value)));
      wrap.appendChild(line);
    });
    return wrap;
  }

function donut(slices) {
  var node = svg("svg", { viewBox: "0 0 42 42", width: "100%", height: "84", "aria-hidden": "true" });
  var live = slices.filter(function (slice) { return slice.value > 0; });
  if (live.length <= 1) {
    node.appendChild(svg("circle", { cx: "21", cy: "21", r: "14", fill: "none", stroke: "var(--accent)", "stroke-width": "7" }));
    return node;
  }
  var total = live.reduce(function (sum, slice) { return sum + slice.value; }, 0) || 1;
  var angle = -Math.PI / 2;
  live.forEach(function (slice, index) {
      if (!slice.value) return;
      var next = angle + (slice.value / total) * Math.PI * 2;
      var large = next - angle > Math.PI ? 1 : 0;
      var x1 = 21 + 14 * Math.cos(angle);
      var y1 = 21 + 14 * Math.sin(angle);
      var x2 = 21 + 14 * Math.cos(next - 0.0001);
      var y2 = 21 + 14 * Math.sin(next - 0.0001);
      node.appendChild(svg("path", {
        d: "M " + x1.toFixed(2) + " " + y1.toFixed(2) + " A 14 14 0 " + large + " 1 " + x2.toFixed(2) + " " + y2.toFixed(2),
        fill: "none",
        stroke: "var(--accent)",
        "stroke-width": "7",
        "stroke-opacity": String(Math.max(0.28, 1 - index * 0.16))
      }));
      angle = next;
    });
    return node;
  }

  function habitRow(habit) {
    var row = el("div", "h-row");
    var swatch = el("i", "h-swatch");
    swatch.style.background = habit.color || "var(--accent)";
    row.appendChild(swatch);
    var copy = el("div", "h-copy");
    copy.appendChild(el("strong", null, habit.name));
    copy.appendChild(el("span", null, habit.catLabel + " · " + habit.streak + "d · " + habit.pct + "%"));
    row.appendChild(copy);
    var sparkHost = el("div", "h-spark");
    sparkHost.appendChild(spark(habit.series, 72, 22, habit.color || ink()));
    row.appendChild(sparkHost);
    row.appendChild(el("b", null, habit.lastLabel));
    return row;
  }

  function filtered() {
    return STATS.habits.filter(function (habit) {
      return hui.cat === "All" || habit.category === hui.cat;
    });
  }

  function sorted() {
    var list = filtered().slice();
    var dir = hui.dir === "asc" ? 1 : -1;
    list.sort(function (a, b) {
      var av;
      var bv;
      if (hui.sort === "name") { av = a.name.toLowerCase(); bv = b.name.toLowerCase(); }
      else if (hui.sort === "streak") { av = a.streak; bv = b.streak; }
      else if (hui.sort === "last") { av = a.lastValue == null ? -1e15 : Number(a.lastValue); bv = b.lastValue == null ? -1e15 : Number(b.lastValue); }
      else { av = a.pct; bv = b.pct; }
      if (av < bv) return -1 * dir;
      if (av > bv) return 1 * dir;
      return a.name < b.name ? -1 : 1;
    });
    return list;
  }

  function chips(host, options, current, onPick) {
    var row = el("div", "h-chips");
    options.forEach(function (option) {
      var button = el("button", "chip" + (option.id === current ? " is-on" : ""), option.label);
      button.type = "button";
      button.setAttribute("aria-pressed", option.id === current ? "true" : "false");
      button.addEventListener("click", function () { onPick(option.id); });
      row.appendChild(button);
    });
    host.appendChild(row);
    return row;
  }

  function kpi(label, value, sub) {
    var box = el("div", "lay-kpi");
    box.appendChild(el("span", "lay-kicker", label));
    box.appendChild(el("strong", "lay-kpi-n", value));
    if (sub) box.appendChild(el("p", "lay-deck", sub));
    return box;
  }

  function kpiRow(items) {
    var row = el("div", "kpi-row cols-4");
    items.forEach(function (item) { row.appendChild(kpi(item[0], item[1], item[2])); });
    return row;
  }

  function rangeLine() {
    return "Sep 1 – Dec 11 · " + STATS.overall.habits + " habits · " + STATS.overall.pct + "% of logged marks";
  }

  function weekDelta(metric, fmt) {
    if (!metric.lastWeek) return "No logged week";
    var last = fmt(metric.lastWeek.sum);
    var text = shortDay(metric.lastWeek.start) + " · " + metric.lastWeek.n + "d · " + last;
    if (!metric.prevWeek) return text;
    var prev = metric.prevWeek.sum;
    var delta = prev ? Math.round(100 * (metric.lastWeek.sum - prev) / prev) : null;
    text += " vs " + shortDay(metric.prevWeek.start) + " " + fmt(prev);
    if (delta != null) text += " (" + (delta > 0 ? "+" : "") + delta + "%)";
    return text;
  }

  function catList(host) {
    host.appendChild(bars(STATS.categories.map(function (cat) {
      return { label: cat.label, value: cat.pct };
    }), function (value) { return value + "%"; }));
  }

  function stepsChart(host) {
    var card = el("div", "lay-card");
    card.appendChild(el("span", "lay-kicker", "Steps"));
    card.appendChild(el("strong", "lay-kpi-n", STATS.steps.best ? fmtNum(STATS.steps.best.value) : "—"));
    card.appendChild(el("p", "lay-deck", "Peak " + (STATS.steps.best ? shortDay(STATS.steps.best.day) : "—") + " · logged through Nov 23"));
    card.appendChild(lineChart(STATS.steps.points, 320, 86, "#fdc700", function (value) { return fmtNum(value); }));
    card.appendChild(el("p", "h-note", weekDelta(STATS.steps, fmtNum)));
    host.appendChild(card);
  }

  function trendGrid(host) {
    var grid = el("div", "h-trends");
    [
      ["Sleep score", STATS.sleepScore, function (v) { return fmtNum(v); }, ""],
      ["Sleep length", STATS.sleepLen, fmtDuration, ""],
      ["Weight", STATS.weight, function (v) { return Number(v).toFixed(1); }, ""],
      ["Water", STATS.water, function (v) { return fmtNum(v); }, ""]
    ].forEach(function (spec) {
      var metric = spec[1];
      var card = el("div", "lay-card");
      card.appendChild(el("span", "lay-kicker", spec[0]));
      var last = metric.points.length ? metric.points[metric.points.length - 1] : null;
      card.appendChild(el("strong", "lay-kpi-n", last ? spec[2](last.value) : "—"));
      card.appendChild(el("p", "lay-deck", last ? shortDay(last.day) : "No log"));
      card.appendChild(spark(metric.series, 140, 28, ink()));
      if (metric.best && metric.worst) {
        card.appendChild(el("p", "h-note", "High " + spec[2](metric.best.value) + " " + shortDay(metric.best.day) + " · low " + spec[2](metric.worst.value) + " " + shortDay(metric.worst.day)));
      }
      grid.appendChild(card);
    });
    host.appendChild(grid);
  }

  function workoutList(host) {
    var card = el("div", "lay-card");
    card.appendChild(el("span", "lay-kicker", "Workout counters"));
    card.appendChild(el("strong", "lay-kpi-n", fmtNum(STATS.workoutTotal)));
    card.appendChild(el("p", "lay-deck", "Fitness counters, all logged reps"));
    STATS.workouts.forEach(function (row) {
      var line = el("div", "h-row");
      var swatch = el("i", "h-swatch");
      swatch.style.background = row.habit.color || "var(--accent)";
      line.appendChild(swatch);
      var copy = el("div", "h-copy");
      copy.appendChild(el("strong", null, row.habit.name));
      copy.appendChild(el("span", null, row.sessions + " logs"));
      line.appendChild(copy);
      var sparkHost = el("div", "h-spark");
      sparkHost.appendChild(spark(row.habit.series, 72, 22, row.habit.color || ink()));
      line.appendChild(sparkHost);
      line.appendChild(el("b", null, row.total ? fmtNum(row.total) : "—"));
      card.appendChild(line);
    });
    host.appendChild(card);
  }

  function habitTable(host, list) {
    var table = el("div", "h-table");
    function sortBtn(id, label) {
      var button = el("button", hui.sort === id ? "is-on" : "", label);
      button.type = "button";
      button.addEventListener("click", function () {
        if (hui.sort === id) hui.dir = hui.dir === "asc" ? "desc" : "asc";
        else { hui.sort = id; hui.dir = id === "name" ? "asc" : "desc"; }
        repaint();
      });
      return button;
    }
    var head = el("div", "h-tr h-th");
    head.appendChild(sortBtn("name", "Habit"));
    head.appendChild(sortBtn("streak", "Streak"));
    head.appendChild(sortBtn("pct", "%"));
    head.appendChild(el("span", null, "Trend"));
    head.appendChild(sortBtn("last", "Last"));
    table.appendChild(head);
    list.forEach(function (habit) {
      var row = el("div", "h-tr");
      var name = el("span", "h-name");
      name.appendChild(el("strong", null, habit.name));
      name.appendChild(el("small", null, habit.catLabel));
      row.appendChild(name);
      row.appendChild(el("span", null, String(habit.streak)));
      row.appendChild(el("span", null, habit.logged ? habit.pct + "%" : "—"));
      var sparkHost = el("span", "h-spark");
      sparkHost.appendChild(spark(habit.series, 64, 18, habit.color || ink()));
      row.appendChild(sparkHost);
      row.appendChild(el("span", null, habit.lastLabel));
      table.appendChild(row);
    });
    host.appendChild(table);
  }

  function dayValues(day) {
    return STATS.habits.filter(function (habit) {
      return habit.points.some(function (point) { return point.day === day; });
    }).map(function (habit) {
      var point = null;
      habit.points.forEach(function (item) { if (item.day === day) point = item; });
      return { habit: habit, value: point ? point.value : null };
    });
  }

  function monthHeat(host, dayPick) {
    var wrap = el("div", "h-months");
    ["2026-09", "2026-10", "2026-11", "2026-12"].forEach(function (key) {
      var block = el("div", "h-month");
      block.appendChild(el("strong", null, monthLabel(key) + " 2026"));
      var grid = el("div", "heat");
      DOW.forEach(function (label) { grid.appendChild(el("span", "heat-dow", label.slice(0, 1))); });
      var first = key + "-01";
      var dow = new Date(parseDay(first)).getUTCDay();
      var pad = (dow + 6) % 7;
      var i;
      for (i = 0; i < pad; i++) grid.appendChild(el("span", "heat-pad"));
      var cursor = first;
      while (cursor.slice(0, 7) === key && cursor <= END) {
        var roll = STATS.dayRoll[cursor];
        var button = el("button", "heat-day" + (cursor === hui.day ? " is-on" : ""));
        button.type = "button";
        var ratio = roll && roll.logged ? roll.done / roll.logged : 0;
        if (roll && roll.logged) {
          var wash = el("i");
          wash.style.opacity = String(0.18 + ratio * 0.82);
          button.appendChild(wash);
        }
        button.appendChild(el("span", null, String(+cursor.slice(8))));
        button.setAttribute("aria-label", shortDay(cursor) + (roll && roll.logged ? ", " + roll.done + " of " + roll.logged : ", no log"));
        (function (day) {
          button.addEventListener("click", function () {
            hui.day = day;
            if (dayPick) dayPick();
            else repaint();
          });
        })(cursor);
        grid.appendChild(button);
        cursor = addDays(cursor, 1);
      }
      block.appendChild(grid);
      wrap.appendChild(block);
    });
    host.appendChild(wrap);
  }

  function oneHabitHeat(host, habit) {
    var grid = el("div", "h-bit");
    var cursor = START;
    var dow = new Date(parseDay(START)).getUTCDay();
    var pad = (dow + 6) % 7;
    var i;
    for (i = 0; i < pad; i++) grid.appendChild(el("i", "off"));
    var book = {};
    habit.points.forEach(function (point) { book[point.day] = point.value; });
    while (cursor <= END) {
      var cell = el("i", book[cursor] == null ? "off" : (isDone(habit, book[cursor]) ? "on" : "no"));
      cell.title = shortDay(cursor) + " " + fmtValue(habit, book[cursor]);
      grid.appendChild(cell);
      cursor = addDays(cursor, 1);
    }
    host.appendChild(grid);
  }

  function metricMini(label, metric, fmt) {
    var box = el("div", "h-mini");
    var top = el("div", "h-mini-top");
    top.appendChild(el("span", "lay-kicker", label));
    var last = metric.points.length ? metric.points[metric.points.length - 1] : null;
    top.appendChild(el("strong", "h-mini-n", last ? fmt(last.value) : "—"));
    box.appendChild(top);
    var chart = el("div", "h-mini-chart");
    chart.appendChild(spark(metric.series, 160, 36, ink()));
    box.appendChild(chart);
    var lo = metric.worst ? fmt(metric.worst.value) : "—";
    var avg = metric.avg != null ? fmt(metric.avg) : "—";
    var hi = metric.best ? fmt(metric.best.value) : "—";
    var extra = "";
    if (metric.lastWeek && metric.prevWeek && metric.prevWeek.sum) {
      var delta = Math.round(100 * (metric.lastWeek.sum - metric.prevWeek.sum) / metric.prevWeek.sum);
      extra = (delta > 0 ? "+" : "") + delta + "%";
    }
    box.appendChild(el("p", "h-mini-facts", "avg " + avg + " · " + lo + "–" + hi + (extra ? " · " + extra : "")));
    return box;
  }

  function dayMini(label, day) {
    var box = el("div", "h-mini");
    var top = el("div", "h-mini-top");
    top.appendChild(el("span", "lay-kicker", label));
    top.appendChild(el("strong", "h-mini-n", day ? shortDay(day.day) : "—"));
    box.appendChild(top);
    if (!day) return box;
    box.appendChild(el("p", "h-mini-facts", day.done + "/" + day.logged + " · " + Math.round(day.ratio * 100) + "%"));
    dayValues(day.day).slice(0, 4).forEach(function (bit) {
      var line = el("p", "h-mini-line");
      line.appendChild(el("span", null, bit.habit.name));
      line.appendChild(el("b", null, fmtValue(bit.habit, bit.value)));
      box.appendChild(line);
    });
    return box;
  }

  function monthBars(metric, fmt, color, mode) {
    return bars(metric.months.map(function (row) {
      var value = null;
      if (row.n) value = mode === "avg" ? row.sum / row.n : row.sum;
      return { label: monthLabel(row.key), value: value, color: color };
    }), fmt);
  }

  function habitItem(habit) {
    return {
      id: habit.id,
      name: habit.name,
      color: habit.color || "",
      series: habit.series,
      streak: habit.streak + "d",
      pct: habit.logged ? habit.pct + "%" : "—",
      last: habit.lastLabel,
      habit: habit
    };
  }

  function metricItems() {
    var week = STATS.steps.lastWeek;
    var prev = STATS.steps.prevWeek;
    var delta = week && prev && prev.sum ? Math.round(100 * (week.sum - prev.sum) / prev.sum) : null;
    return [
      {
        id: "m-done",
        name: "Completion",
        series: [],
        streak: "",
        pct: "",
        last: STATS.overall.pct + "%",
        note: STATS.overall.done + " / " + STATS.overall.logged + " logged marks",
        cats: true
      },
      {
        id: "m-streak",
        name: "Longest streak",
        series: [],
        streak: "",
        pct: "",
        last: STATS.longest.streak + "d",
        note: STATS.longest.name
      },
      {
        id: "m-week",
        name: "Steps week",
        series: STATS.steps.weeks.map(function (row) { return row.sum || 0; }),
        points: STATS.steps.weeks.map(function (row) { return { day: row.start, value: row.sum || 0 }; }),
        fmt: fmtNum,
        streak: week ? week.n + "d" : "",
        pct: delta == null ? "" : (delta > 0 ? "+" : "") + delta + "%",
        last: week ? fmtNum(week.sum) : "—",
        note: weekDelta(STATS.steps, fmtNum)
      },
      {
        id: "m-reps",
        name: "Workout reps",
        series: [],
        streak: "",
        pct: "",
        last: fmtNum(STATS.workoutTotal),
        reps: true
      }
    ];
  }

  function lineInner(item) {
    var frag = document.createDocumentFragment();
    var name = el("span", "t-name");
    if (item.color) {
      var swatch = el("i", "h-swatch");
      swatch.style.background = item.color;
      name.appendChild(swatch);
    }
    name.appendChild(document.createTextNode(item.name));
    frag.appendChild(name);
    var sparkHost = el("span", "t-spark");
    if (item.series && item.series.length) sparkHost.appendChild(spark(item.series, 52, 14, item.color || ink()));
    frag.appendChild(sparkHost);
    frag.appendChild(el("span", "t-num", item.streak || ""));
    frag.appendChild(el("span", "t-num", item.pct || ""));
    frag.appendChild(el("span", "t-last", item.last || "—"));
    return frag;
  }

  function openPanel(item) {
    var panel = el("div", "x-panel");
    if (item.habit) {
      panel.appendChild(lineChart(item.habit.points, 360, 72, item.habit.color || ink(), function (value) {
        return fmtValue(item.habit, value);
      }));
      oneHabitHeat(panel, item.habit);
      var nums = item.habit.points.map(function (point) { return point.value; }).filter(function (value) {
        return typeof value === "number";
      });
      var min = nums.length ? Math.min.apply(null, nums) : null;
      var max = nums.length ? Math.max.apply(null, nums) : null;
      var avg = nums.length ? nums.reduce(function (sum, value) { return sum + value; }, 0) / nums.length : null;
      var facts = item.habit.streak + "d streak · " + item.habit.done + "/" + item.habit.logged;
      if (min != null) {
        facts += " · min " + fmtValue(item.habit, min) + " · avg " + fmtValue(item.habit, avg) + " · max " + fmtValue(item.habit, max);
      }
      if (item.habit.latest) facts += " · last " + shortDay(item.habit.latest);
      panel.appendChild(el("p", "h-note", facts));
    } else if (item.points && item.points.length) {
      panel.appendChild(lineChart(item.points, 360, 72, ink(), item.fmt || fmtNum));
      if (item.note) panel.appendChild(el("p", "h-note", item.note));
    } else if (item.cats) {
      catList(panel);
    } else if (item.reps) {
      STATS.workouts.forEach(function (row) {
        panel.appendChild(el("p", "h-note", row.habit.name + " · " + fmtNum(row.total)));
      });
    } else if (item.note) {
      panel.appendChild(el("p", "h-note", item.note));
    }
    return panel;
  }

  function paintLines(host, items, expandable) {
    var list = el("div", "t-list");
    items.forEach(function (item) {
      var open = !!(expandable && hui.open[item.id]);
      var wrap = el("div", "t-item" + (open ? " is-open" : ""));
      if (expandable) {
        var button = el("button", "t-row");
        button.type = "button";
        button.setAttribute("aria-expanded", open ? "true" : "false");
        button.appendChild(lineInner(item));
        button.addEventListener("click", function () {
          hui.open[item.id] = !hui.open[item.id];
          if (!hui.open[item.id]) hui.all = false;
          repaint();
        });
        wrap.appendChild(button);
        if (open) wrap.appendChild(openPanel(item));
      } else {
        var row = el("div", "t-row");
        row.appendChild(lineInner(item));
        wrap.appendChild(row);
      }
      list.appendChild(wrap);
    });
    host.appendChild(list);
  }

  function setAll(on, items) {
    hui.all = on;
    items.forEach(function (item) { hui.open[item.id] = on; });
    repaint();
  }

  function expandItems() {
    return metricItems().concat(STATS.habits.map(habitItem));
  }

function section(host, id, title, summary, open) {
  var button = el("button", "acc");
  button.type = "button";
  button.setAttribute("aria-expanded", open ? "true" : "false");
  button.appendChild(el("span", null, title));
  button.appendChild(el("span", "h-acc-sum", summary));
    button.addEventListener("click", function () {
      hui.stack = hui.stack === id ? "" : id;
      repaint();
    });
    host.appendChild(button);
    return open;
  }

  function reg(view, id, name, about, tile, draw) {
    global.StyleLayouts.defineHabit(view, id, name, about, function (body) {
      if (!STATS) return;
      draw(body);
    }, tile);
  }

  function register() {
    if (!global.StyleLayouts) return;

    reg("scroll", "header", "Range", "Sep 1 to Dec 11, habit count, and how many marks were logged.", "", function (body) {
      var card = el("div", "lay-card");
      card.appendChild(el("span", "lay-kicker", "Habit log"));
      card.appendChild(el("h3", "lay-title", rangeLine()));
      card.appendChild(kpiRow([
        ["Logged", fmtNum(STATS.overall.logged), "marks"],
        ["Done", STATS.overall.pct + "%", STATS.overall.done + " yes"],
        ["Longest streak", STATS.longest.streak + "d", STATS.longest.name],
        ["Days", String(STATS.overall.days), "in range"]
      ]));
      body.appendChild(card);
    });
    reg("scroll", "filter", "Categories", "Filter the list to one category. Empty categories stay off the row.", "", function (body) {
      var options = [{ id: "All", label: "All" }].concat(STATS.categories.map(function (cat) {
        return { id: cat.id, label: cat.label };
      }));
      chips(body, options, hui.cat, function (id) { hui.cat = id; repaint(); });
    });
    reg("scroll", "kpis", "Totals", "Completion, current longest streak, last steps week, and workout reps.", "", function (body) {
      body.appendChild(kpiRow([
        ["Completion", STATS.overall.pct + "%", "of logged"],
        ["Streak", STATS.longest.streak + "d", STATS.longest.name],
        ["Steps week", STATS.steps.lastWeek ? fmtNum(STATS.steps.lastWeek.sum) : "—", STATS.steps.lastWeek ? shortDay(STATS.steps.lastWeek.start) : ""],
        ["Workouts", fmtNum(STATS.workoutTotal), "reps"]
      ]));
    });
    reg("scroll", "line", "Steps", "Steps from Sep 1 through Nov 23. Missing days stay off the line.", "", function (body) {
      stepsChart(body);
    });
    reg("scroll", "weeks", "Weeks and months", "Last logged steps week against the one before, and Sep–Dec totals.", "", function (body) {
      var grid = el("div", "h-split2");
      var week = el("div", "lay-card");
      week.appendChild(el("span", "lay-kicker", "Steps by week"));
      week.appendChild(el("p", "h-note", weekDelta(STATS.steps, fmtNum)));
      week.appendChild(bars(STATS.steps.weeks.slice(-8).map(function (row) {
        return { label: shortDay(row.start), value: row.sum, color: "#fdc700" };
      }), fmtNum));
      var month = el("div", "lay-card");
      month.appendChild(el("span", "lay-kicker", "Steps by month"));
      month.appendChild(bars(STATS.steps.months.map(function (row) {
        return { label: monthLabel(row.key), value: row.n ? row.sum : null, color: "#fdc700" };
      }), fmtNum));
      month.appendChild(el("p", "h-note", "Weekdays"));
      month.appendChild(bars(STATS.weekdays.map(function (row) {
        return { label: row.label, value: row.pct };
      }), function (value) { return value + "%"; }));
      grid.appendChild(week);
      grid.appendChild(month);
      body.appendChild(grid);
    });
    reg("scroll", "jobs", "Habits", "Every habit in the filter, with streak, completion, sparkline, and last value.", "", function (body) {
      var card = el("div", "lay-card");
      filtered().forEach(function (habit) { card.appendChild(habitRow(habit)); });
      body.appendChild(card);
    });
    reg("scroll", "spools", "Categories", "Done marks over logged marks for each category that has habits.", "", function (body) {
      var card = el("div", "lay-card");
      catList(card);
      body.appendChild(card);
    });

    reg("tabs", "tabbar", "Tab bar", "Pinned, trends, workouts, and yes/no.", "", function (body) {
      chips(body, [
        { id: "pinned", label: "Pinned" },
        { id: "trends", label: "Trends" },
        { id: "work", label: "Workouts" },
        { id: "yes", label: "Yes/no" }
      ], hui.tab, function (id) { hui.tab = id; repaint(); });
    });
    reg("tabs", "list", "Pinned", "Pinned habits with streak, percent, and a sparkline.", "", function (body) {
      var card = el("div", "lay-card");
      STATS.pinned.forEach(function (habit) { card.appendChild(habitRow(habit)); });
      body.appendChild(card);
    });
    reg("tabs", "spark", "Trends", "Steps, sleep score, sleep length, and weight.", "", function (body) {
      stepsChart(body);
      trendGrid(body);
    });
    reg("tabs", "bar", "Workouts", "Counter totals for the fitness habits.", "", function (body) {
      workoutList(body);
    });
    reg("tabs", "gauge", "Yes/no", "Completion for every yes/no habit.", "", function (body) {
      var card = el("div", "lay-card");
      var yes = STATS.habits.filter(function (habit) { return habit.type === "yesno"; });
      card.appendChild(bars(yes.map(function (habit) {
        return { label: habit.name, value: habit.logged ? habit.pct : null };
      }), function (value) { return value + "%"; }));
      body.appendChild(card);
    });
    reg("tabs", "header", "Range", "The sample range and overall completion.", "", function (body) {
      body.appendChild(el("p", "h-note", rangeLine()));
    });

    reg("thin", "metrics", "Totals", "Completion, longest streak, last steps week, and workout reps.", "", function (body) {
      paintLines(body, metricItems(), false);
    });
    reg("thin", "rows", "Habits", "Every habit on one hairline row: sparkline, streak, percent, and last value.", "", function (body) {
      paintLines(body, STATS.habits.map(habitItem), false);
    });
    reg("expand", "bar", "Expand", "Open every row, or close them.", "", function (body) {
      var bar = el("div", "x-bar");
      var items = expandItems();
      var all = el("button", hui.all ? "is-on" : "", "Expand all");
      all.type = "button";
      all.addEventListener("click", function () { setAll(true, items); });
      var none = el("button", hui.all ? "" : "is-on", "Collapse all");
      none.type = "button";
      none.addEventListener("click", function () { setAll(false, items); });
      bar.appendChild(all);
      bar.appendChild(none);
      body.appendChild(bar);
    });
    reg("expand", "metrics", "Totals", "The same totals. Tap a row for the chart or the breakdown.", "", function (body) {
      paintLines(body, metricItems(), true);
    });
    reg("expand", "rows", "Habits", "Tap a habit for its chart, calendar strip, and min, avg, and max.", "", function (body) {
      paintLines(body, STATS.habits.map(habitItem), true);
    });

    reg("bento", "line", "Steps", "Steps trend through Nov 23.", "tile-2", function (body) { stepsChart(body); });
    reg("bento", "score", "Sleep score", "Latest sleep score, sparkline, and min, avg, and max.", "tile-1", function (body) {
      body.appendChild(metricMini("Score", STATS.sleepScore, fmtNum));
    });
    reg("bento", "sleep", "Sleep length", "Latest sleep length, sparkline, and min, avg, and max.", "tile-1", function (body) {
      body.appendChild(metricMini("Sleep", STATS.sleepLen, fmtDuration));
    });
    reg("bento", "weight", "Weight", "Latest weight, sparkline, and min, avg, and max.", "tile-1", function (body) {
      body.appendChild(metricMini("Weight", STATS.weight, function (value) { return Number(value).toFixed(1); }));
    });
    reg("bento", "water", "Water", "Latest glasses, sparkline, and min, avg, and max.", "tile-1", function (body) {
      body.appendChild(metricMini("Water", STATS.water, function (value) { return Number(value).toFixed(1); }));
    });
    reg("bento", "donut", "Categories", "Share of done marks by category.", "tile-2", function (body) {
      var card = el("div", "lay-card");
      card.appendChild(el("span", "lay-kicker", "Done by category"));
      var row = el("div", "h-donut");
      row.appendChild(donut(STATS.categories.map(function (cat) { return { label: cat.label, value: cat.done }; })));
      var key = el("div", "h-key");
      STATS.categories.forEach(function (cat) {
        key.appendChild(el("span", null, cat.label + " " + cat.pct + "%"));
      });
      row.appendChild(key);
      card.appendChild(row);
      body.appendChild(card);
    });
    reg("bento", "heat", "Calendar", "Sep–Dec colored by how much of the day was done.", "tile-2", function (body) {
      var card = el("div", "lay-card");
      card.appendChild(el("span", "lay-kicker", "Days done"));
      var strip = el("div", "h-bit");
      STATS.dates.forEach(function (day) {
        var roll = STATS.dayRoll[day];
        var cell = el("i", roll.logged ? "on" : "off");
        if (roll.logged) cell.style.opacity = String(0.2 + 0.8 * roll.done / roll.logged);
        strip.appendChild(cell);
      });
      card.appendChild(strip);
      if (STATS.bestDay) card.appendChild(el("p", "h-note", "Best " + shortDay(STATS.bestDay.day) + " " + STATS.bestDay.done + "/" + STATS.bestDay.logged));
      body.appendChild(card);
    });
    reg("bento", "week", "This week", "Last steps week against the previous logged week.", "tile-2", function (body) {
      var card = el("div", "lay-card");
      card.appendChild(el("span", "lay-kicker", "Steps weeks"));
      card.appendChild(el("p", "h-note", weekDelta(STATS.steps, fmtNum)));
      card.appendChild(bars(STATS.steps.weeks.filter(function (row) { return row.n >= 4; }).slice(-6).map(function (row) {
        return { label: shortDay(row.start), value: row.sum, color: "#fdc700" };
      }), fmtNum));
      body.appendChild(card);
    });
    reg("bento", "month", "Months", "Steps, sleep score, and weight by month.", "tile-4", function (body) {
      var card = el("div", "lay-card");
      card.appendChild(el("span", "lay-kicker", "By month"));
      card.appendChild(el("p", "h-note", "Steps"));
      card.appendChild(monthBars(STATS.steps, fmtNum, "#fdc700", "sum"));
      card.appendChild(el("p", "h-note", "Sleep score"));
      card.appendChild(monthBars(STATS.sleepScore, function (value) { return fmtNum(Math.round(value)); }, "", "avg"));
      card.appendChild(el("p", "h-note", "Weight"));
      card.appendChild(monthBars(STATS.weight, function (value) { return Number(value).toFixed(1); }, "", "avg"));
      body.appendChild(card);
    });
    reg("bento", "best", "Best day", "The day with the most habits done, and what was logged.", "tile-2", function (body) {
      body.appendChild(dayMini("Best day", STATS.bestDay));
    });
    reg("bento", "worst", "Worst day", "Lowest completion among days with at least four logs, and what was logged.", "tile-2", function (body) {
      body.appendChild(dayMini("Worst day", STATS.worstDay));
    });
    reg("bento", "streak", "Streak", "The longest current streak and which habit holds it.", "tile-1", function (body) {
      body.appendChild(kpi("Streak", STATS.longest.streak + "d", STATS.longest.name));
    });
    reg("bento", "done", "Completion", "Done marks over every logged mark.", "tile-1", function (body) {
      body.appendChild(kpi("Done", STATS.overall.pct + "%", STATS.overall.done + " / " + STATS.overall.logged));
    });
    reg("bento", "kpi", "Totals", "Completion, streak, steps, and workout reps.", "tile-2", function (body) {
      body.appendChild(kpiRow([
        ["Done", STATS.overall.pct + "%", ""],
        ["Streak", STATS.longest.streak + "d", ""],
        ["Steps", STATS.steps.lastWeek ? fmtNum(STATS.steps.lastWeek.sum) : "—", ""],
        ["Reps", fmtNum(STATS.workoutTotal), ""]
      ]));
    });
    reg("bento", "spark", "Sleep score", "Sleep score from Sep 1 to Dec 11.", "tile-fill", function (body) {
      var card = el("div", "lay-card");
      card.appendChild(el("span", "lay-kicker", "Sleep score"));
      card.appendChild(lineChart(STATS.sleepScore.points, 280, 64, ink(), fmtNum));
      if (STATS.sleepScore.best) {
        card.appendChild(el("p", "h-note", "High " + fmtNum(STATS.sleepScore.best.value) + " · low " + fmtNum(STATS.sleepScore.worst.value)));
      }
      body.appendChild(card);
    });
    reg("bento", "hero", "Range", "Sample range, habit count, and logged marks.", "tile-fill", function (body) {
      var card = el("div", "lay-card h-hero");
      card.appendChild(el("strong", null, rangeLine()));
      card.appendChild(el("span", null, "Steps through Nov 23 · sleep and weight through Dec 11"));
      body.appendChild(card);
    });
    reg("bento", "work", "Workouts", "Each fitness counter, its total, and a sparkline.", "tile-fill", function (body) {
      workoutList(body);
    });
    reg("bento", "pinned", "Pinned", "The pinned habits and their last values.", "tile-fill", function (body) {
      var card = el("div", "lay-card");
      STATS.pinned.forEach(function (habit) { card.appendChild(habitRow(habit)); });
      body.appendChild(card);
    });
    reg("bento", "card", "All habits", "A dense index of every habit.", "tile-fill", function (body) {
      var card = el("div", "lay-card");
      STATS.habits.forEach(function (habit) { card.appendChild(habitRow(habit)); });
      body.appendChild(card);
    });

    reg("table", "bars", "Categories", "Completion by category.", "", function (body) {
      var card = el("div", "lay-card");
      catList(card);
      body.appendChild(card);
    });
    reg("table", "sort", "Sort", "Sort the table by habit, streak, completion, or last value.", "", function (body) {
      chips(body, [
        { id: "All", label: "All" }
      ].concat(STATS.categories.map(function (cat) { return { id: cat.id, label: cat.label }; })), hui.cat, function (id) {
        hui.cat = id;
        repaint();
      });
    });
    reg("table", "table", "All habits", "Sortable rows with a sparkline in each row.", "", function (body) {
      var card = el("div", "lay-card");
      habitTable(card, sorted());
      body.appendChild(card);
    });

    reg("timeline", "header", "Last 21 days", "Done and logged counts for the last three weeks.", "", function (body) {
      body.appendChild(el("p", "h-note", "Nov 21 – Dec 11 · " + rangeLine()));
    });
    reg("timeline", "spark", "Done per day", "How many habits were done on each of the last 21 days.", "", function (body) {
      var card = el("div", "lay-card");
      card.appendChild(bars(STATS.recent.map(function (day) {
        return { label: shortDay(day), value: STATS.dayRoll[day].done };
      }), fmtNum));
      body.appendChild(card);
    });
    reg("timeline", "rail", "Day rail", "Each recent day lists the habits that were logged.", "", function (body) {
      var list = el("div", "h-rail");
      STATS.recent.slice().reverse().forEach(function (day) {
        var roll = STATS.dayRoll[day];
        var item = el("article", "lay-card");
        item.appendChild(el("strong", null, shortDay(day) + " · " + roll.done + "/" + roll.logged));
        var bits = dayValues(day);
        if (!bits.length) item.appendChild(el("p", "h-note", "No marks"));
        bits.forEach(function (bit) {
          item.appendChild(el("p", "h-note", bit.habit.name + " " + fmtValue(bit.habit, bit.value)));
        });
        list.appendChild(item);
      });
      body.appendChild(list);
    });

    reg("dashboard", "header", "Overview", "Range, best day, and worst day.", "", function (body) {
      var card = el("div", "lay-card");
      card.appendChild(el("h3", "lay-title", rangeLine()));
      var bits = [];
      if (STATS.bestDay) bits.push("Best " + shortDay(STATS.bestDay.day) + " " + STATS.bestDay.done + "/" + STATS.bestDay.logged);
      if (STATS.worstDay) bits.push("Worst " + shortDay(STATS.worstDay.day) + " " + STATS.worstDay.done + "/" + STATS.worstDay.logged);
      card.appendChild(el("p", "h-note", bits.join(" · ")));
      body.appendChild(card);
    });
    reg("dashboard", "kpis", "Totals", "Completion, streak, last steps week, workout reps.", "", function (body) {
      body.appendChild(kpiRow([
        ["Done", STATS.overall.pct + "%", STATS.overall.done + "/" + STATS.overall.logged],
        ["Streak", STATS.longest.streak + "d", STATS.longest.name],
        ["Steps", STATS.steps.lastWeek ? fmtNum(STATS.steps.lastWeek.sum) : "—", "last week"],
        ["Reps", fmtNum(STATS.workoutTotal), "fitness"]
      ]));
    });
    reg("dashboard", "line", "Steps", "Steps trend and the week-over-week line.", "", function (body) { stepsChart(body); });
    reg("dashboard", "donut", "Categories", "Category completion.", "", function (body) {
      var card = el("div", "lay-card");
      catList(card);
      body.appendChild(card);
    });
    reg("dashboard", "bar", "Workouts", "Fitness counter totals.", "", function (body) { workoutList(body); });
    reg("dashboard", "gauge", "Sleep and weight", "Sleep score, sleep length, and weight.", "", function (body) { trendGrid(body); });

    reg("stack", "header", "Range", "The sample range stays visible above the stacks.", "", function (body) {
      body.appendChild(el("p", "h-note", rangeLine()));
    });
    reg("stack", "jobs", "Trends", "Steps, sleep, and weight. The closed row keeps the latest numbers.", "", function (body) {
      var open = section(body, "trends", "Trends", weekDelta(STATS.steps, fmtNum), hui.stack === "trends");
      if (open) { stepsChart(body); trendGrid(body); }
    });
    reg("stack", "spools", "Workouts", "Fitness counters. The closed row keeps the rep total.", "", function (body) {
      var open = section(body, "work", "Workouts", fmtNum(STATS.workoutTotal) + " reps", hui.stack === "work");
      if (open) workoutList(body);
    });
    reg("stack", "spend", "Yes/no", "Yes/no completion. The closed row keeps the overall percent.", "", function (body) {
      var yes = STATS.habits.filter(function (habit) { return habit.type === "yesno"; });
      var logged = 0;
      var done = 0;
      yes.forEach(function (habit) { logged += habit.logged; done += habit.done; });
      var pct = logged ? Math.round(100 * done / logged) : 0;
      var open = section(body, "yes", "Yes/no", pct + "% of logged", hui.stack === "yes");
      if (open) {
        var card = el("div", "lay-card");
        card.appendChild(bars(yes.map(function (habit) {
          return { label: habit.name, value: habit.logged ? habit.pct : null };
        }), function (value) { return value + "%"; }));
        body.appendChild(card);
      }
    });

    reg("magazine", "hero", "Stat band", "A short band of the four headline numbers.", "", function (body) {
      var band = el("div", "mag-hero h-hero");
      band.appendChild(el("span", "lay-kicker", "Sep 1 – Dec 11"));
      band.appendChild(kpiRow([
        ["Done", STATS.overall.pct + "%", ""],
        ["Streak", STATS.longest.streak + "d", STATS.longest.name],
        ["Steps", STATS.steps.best ? fmtNum(STATS.steps.best.value) : "—", "peak"],
        ["Reps", fmtNum(STATS.workoutTotal), ""]
      ]));
      body.appendChild(band);
    });
    reg("magazine", "deck", "Best and worst", "Best day, worst day, and the weekday pattern.", "", function (body) {
      var grid = el("div", "h-split2");
      var left = el("div", "lay-card");
      if (STATS.bestDay) left.appendChild(kpi("Best", shortDay(STATS.bestDay.day), STATS.bestDay.done + "/" + STATS.bestDay.logged));
      if (STATS.worstDay) left.appendChild(kpi("Worst", shortDay(STATS.worstDay.day), STATS.worstDay.done + "/" + STATS.worstDay.logged));
      var right = el("div", "lay-card");
      right.appendChild(bars(STATS.weekdays.map(function (row) {
        return { label: row.label, value: row.pct };
      }), function (value) { return value + "%"; }));
      grid.appendChild(left);
      grid.appendChild(right);
      body.appendChild(grid);
    });
    reg("magazine", "stats", "Small charts", "Sleep score, sleep length, and weight side by side.", "", function (body) {
      trendGrid(body);
    });
    reg("magazine", "line", "Steps", "The steps trend.", "", function (body) { stepsChart(body); });
    reg("magazine", "cards", "Habit index", "Every habit, dense, with a sparkline.", "", function (body) {
      var card = el("div", "lay-card");
      STATS.habits.forEach(function (habit) { card.appendChild(habitRow(habit)); });
      body.appendChild(card);
    });

    reg("calendar", "nav", "Jump", "Jump to the best day, the worst day, or Dec 11.", "", function (body) {
      var row = el("div", "h-chips");
      [
        ["best", "Best day", STATS.bestDay && STATS.bestDay.day],
        ["worst", "Worst day", STATS.worstDay && STATS.worstDay.day],
        ["end", "Dec 11", "2026-12-11"]
      ].forEach(function (item) {
        if (!item[2]) return;
        var button = el("button", "chip" + (hui.day === item[2] ? " is-on" : ""), item[1] + " " + shortDay(item[2]));
        button.type = "button";
        button.addEventListener("click", function () { hui.day = item[2]; repaint(); });
        row.appendChild(button);
      });
      body.appendChild(row);
    });
    reg("calendar", "heat", "Calendar", "September through December. Darker days got more of their logged habits done.", "", function (body) {
      var card = el("div", "lay-card");
      monthHeat(card);
      body.appendChild(card);
    });
    reg("calendar", "day", "That day", "Every habit logged on the day you tap.", "", function (body) {
      var card = el("div", "lay-card");
      var roll = STATS.dayRoll[hui.day] || { done: 0, logged: 0 };
      card.appendChild(el("h3", "lay-sub", shortDay(hui.day) + " · " + roll.done + "/" + roll.logged));
      var bits = dayValues(hui.day);
      if (!bits.length) card.appendChild(el("p", "h-note", "Nothing logged."));
      bits.forEach(function (bit) {
        card.appendChild(el("p", "h-note", bit.habit.name + " · " + fmtValue(bit.habit, bit.value)));
      });
      body.appendChild(card);
    });
  }

  function cell(span, fill) {
    var node = el("div", "my-cell tile-" + span);
    fill(node);
    return node;
  }

  function drawPage(host) {
    if (!STATS) {
      host.appendChild(el("p", "h-note", "Habit sample did not load."));
      return;
    }
    var board = el("div", "my");
    var grid = el("div", "bento my-bento");
    grid.appendChild(cell(4, function (node) {
      node.appendChild(kpiRow([
        ["Done", STATS.overall.pct + "%", STATS.overall.done + "/" + STATS.overall.logged],
        ["Streak", STATS.longest.streak + "d", STATS.longest.name],
        ["Steps", STATS.steps.lastWeek ? fmtNum(STATS.steps.lastWeek.sum) : "—", STATS.steps.lastWeek ? shortDay(STATS.steps.lastWeek.start) : ""],
        ["Reps", fmtNum(STATS.workoutTotal), "fitness"]
      ]));
    }));
    grid.appendChild(cell(2, stepsChart));
    grid.appendChild(cell(2, function (node) {
      var card = el("div", "lay-card");
      card.appendChild(el("span", "lay-kicker", "Sleep score"));
      card.appendChild(lineChart(STATS.sleepScore.points, 320, 72, ink(), fmtNum));
      if (STATS.sleepScore.best) {
        card.appendChild(el("p", "h-note", "Sep 1 – Dec 11 · high " + fmtNum(STATS.sleepScore.best.value) + " · low " + fmtNum(STATS.sleepScore.worst.value)));
      }
      node.appendChild(card);
    }));
    grid.appendChild(cell(2, function (node) { node.appendChild(metricMini("Sleep", STATS.sleepLen, fmtDuration)); }));
    grid.appendChild(cell(1, function (node) { node.appendChild(metricMini("Weight", STATS.weight, function (value) { return Number(value).toFixed(1); })); }));
    grid.appendChild(cell(1, function (node) { node.appendChild(metricMini("Water", STATS.water, function (value) { return Number(value).toFixed(1); })); }));
    grid.appendChild(cell(2, function (node) {
      var card = el("div", "lay-card");
      card.appendChild(el("span", "lay-kicker", "Done by category"));
      var row = el("div", "h-donut");
      row.appendChild(donut(STATS.categories.map(function (cat) { return { label: cat.label, value: cat.done }; })));
      var key = el("div", "h-key");
      STATS.categories.forEach(function (cat) { key.appendChild(el("span", null, cat.label + " " + cat.pct + "%")); });
      row.appendChild(key);
      card.appendChild(row);
      node.appendChild(card);
    }));
    grid.appendChild(cell(2, function (node) {
      var card = el("div", "lay-card");
      card.appendChild(el("span", "lay-kicker", "Completion by category"));
      catList(card);
      node.appendChild(card);
    }));
    grid.appendChild(cell(4, function (node) {
      var card = el("div", "lay-card");
      card.appendChild(el("span", "lay-kicker", "Days done"));
      monthHeat(card);
      node.appendChild(card);
    }));
    grid.appendChild(cell(2, function (node) {
      var card = el("div", "lay-card");
      card.appendChild(el("span", "lay-kicker", "Steps weeks"));
      card.appendChild(el("p", "h-note", weekDelta(STATS.steps, fmtNum)));
      card.appendChild(bars(STATS.steps.weeks.filter(function (row) { return row.n >= 4; }).slice(-6).map(function (row) {
        return { label: shortDay(row.start), value: row.sum, color: "#fdc700" };
      }), fmtNum));
      node.appendChild(card);
    }));
    grid.appendChild(cell(2, function (node) {
      var card = el("div", "lay-card");
      card.appendChild(el("span", "lay-kicker", "By month"));
      card.appendChild(el("p", "h-note", "Steps"));
      card.appendChild(monthBars(STATS.steps, fmtNum, "#fdc700", "sum"));
      card.appendChild(el("p", "h-note", "Sleep score"));
      card.appendChild(monthBars(STATS.sleepScore, function (value) { return fmtNum(Math.round(value)); }, "", "avg"));
      card.appendChild(el("p", "h-note", "Weight"));
      card.appendChild(monthBars(STATS.weight, function (value) { return Number(value).toFixed(1); }, "", "avg"));
      node.appendChild(card);
    }));
    grid.appendChild(cell(4, function (node) {
      node.appendChild(el("p", "lay-kicker", "Workouts"));
      paintLines(node, STATS.workouts.map(function (row) { return habitItem(row.habit); }), true);
    }));
    grid.appendChild(cell(4, function (node) {
      node.appendChild(el("p", "lay-kicker", "Pinned"));
      paintLines(node, STATS.pinned.map(habitItem), true);
    }));
    grid.appendChild(cell(4, function (node) {
      var bar = el("div", "x-bar");
      var items = STATS.habits.map(habitItem);
      var all = el("button", hui.all ? "is-on" : "", "Expand all");
      all.type = "button";
      all.addEventListener("click", function () { setAll(true, items); });
      var none = el("button", hui.all ? "" : "is-on", "Collapse all");
      none.type = "button";
      none.addEventListener("click", function () { setAll(false, items); });
      bar.appendChild(all);
      bar.appendChild(el("span", "lay-kicker", "Every habit"));
      bar.appendChild(none);
      node.appendChild(bar);
      paintLines(node, items, true);
    }));
    board.appendChild(grid);

    var tabs = el("div", "my-tabs");
    [
      ["pinned", "Pinned"],
      ["trends", "Trends"],
      ["work", "Workouts"],
      ["yes", "Yes/no"]
    ].forEach(function (spec) {
      var button = el("button", hui.pageTab === spec[0] ? "is-on" : "", spec[1]);
      button.type = "button";
      button.addEventListener("click", function () {
        hui.pageTab = spec[0];
        repaint();
      });
      tabs.appendChild(button);
    });
    board.appendChild(tabs);

    var panel = el("div", "my-panel");
    if (hui.pageTab === "trends") {
      panel.appendChild(cell(4, stepsChart));
      [
        ["Sleep score", STATS.sleepScore, fmtNum],
        ["Sleep length", STATS.sleepLen, fmtDuration],
        ["Weight", STATS.weight, function (value) { return Number(value).toFixed(1); }]
      ].forEach(function (spec) {
        var card = el("div", "lay-card");
        card.appendChild(el("span", "lay-kicker", spec[0]));
        card.appendChild(lineChart(spec[1].points, 320, 64, ink(), spec[2]));
        panel.appendChild(card);
      });
    } else if (hui.pageTab === "work") {
      paintLines(panel, STATS.workouts.map(function (row) { return habitItem(row.habit); }), true);
    } else if (hui.pageTab === "yes") {
      paintLines(panel, STATS.habits.filter(function (habit) { return habit.type === "yesno"; }).map(habitItem), true);
    } else {
      paintLines(panel, STATS.pinned.map(habitItem), true);
    }
    board.appendChild(panel);
    host.appendChild(board);
  }

  function settle(data) {
    DATA = data;
    failed = !data;
    STATS = data ? compute(data) : null;
    var pending = waiters;
    waiters = null;
    pending.forEach(function (fn) {
      try { fn(); } catch (e) { /* a painter can fail without blocking the rest */ }
    });
  }

  var sampleUrl = /\/page(\/|$)/.test(location.pathname) ? "../habit-sample.json" : "habit-sample.json";
  fetch(sampleUrl).then(function (res) {
    if (!res.ok) throw new Error("missing");
    return res.json();
  }).then(settle).catch(function () { settle(null); });

  register();

  global.HabitViews = {
    ready: function () { return !!STATS; },
    failed: function () { return failed; },
    whenReady: function (fn) {
      if (waiters === null) fn();
      else waiters.push(fn);
    },
    tab: function () { return hui.tab; },
    pane: function () { return hui.pane; },
    stats: function () { return STATS; },
    renderPage: function (host) {
      pageHost = host;
      if (STATS || failed) {
        host.textContent = "";
        drawPage(host);
      }
    }
  };
})(window);
