/* Style Lab layouts. One bench log, eleven arrangements. Favorites live in style-lab-v1. */
(function (global) {
  var VIEWS = [
    { id: "scroll", chip: "Scroll", name: "Long scroll", about: "One long page: a header, filters, totals, a weekly line, then job cards and spools." },
    { id: "tabs", chip: "Tabs", name: "Tabs", about: "Jobs, spools, and spend as tabs. The tab bar stays while the page under it swaps." },
    { id: "thin", chip: "Thin", name: "Thin rows", about: "One job or total per hairline row: name, numbers, and status on a single line." },
    { id: "expand", chip: "Expand", name: "Expandable rows", about: "The same thin rows. Tap a row to open its note, or expand every row." },
    { id: "bento", chip: "Bento", name: "Card grid", about: "A mixed grid: a large card, small tiles for a total, a sparkline, a donut, and a calendar, then another card." },
    { id: "table", chip: "Table", name: "Dense table", about: "A bar chart of hours, then a tight table you sort by column." },
    { id: "timeline", chip: "Timeline", name: "Timeline", about: "A date range, a thin weekly sparkline, and jobs on a vertical rail." },
    { id: "dashboard", chip: "Board", name: "Dashboard", about: "KPI tiles, a weekly line, a material donut, category bars, and a filament gauge." },
    { id: "stack", chip: "Stack", name: "Stacked sections", about: "Sections stacked on one page. Opening one shows its chart and closes the others." },
    { id: "magazine", chip: "Magazine", name: "Magazine", about: "A full-width hero, a deck, three large figures, a chart feature, and a short row of other jobs." },
    { id: "calendar", chip: "Calendar", name: "Calendar", about: "A month grid filled by how much filament each day used, and the jobs for the day you tap." }
  ];

  var VIEW_IDS = {};
  VIEWS.forEach(function (view) { VIEW_IDS[view.id] = 1; });

var HABIT_ABOUT = {
  scroll: "One long page: range, category filter, totals, the steps line, week and month comparisons, every habit, and category rollups.",
  tabs: "Pinned, trends, workouts, and yes/no. The tab bar stays while the page under it swaps.",
  thin: "One habit or metric per hairline row: name, sparkline, streak, percent, and the latest value.",
  expand: "The same thin rows. Tap a row for its chart, calendar strip, and stats. Expand all or collapse all.",
  bento: "A packed grid: steps, sleep, weight, water, category mix, a calendar, week and month comparisons, workouts, and every habit.",
  table: "Category completion, then every habit in a tight table with a sparkline on the row.",
  timeline: "The last 21 days as counts and a rail of what was logged each day.",
  dashboard: "Completion, streak, steps, sleep, weight, category rollups, and workout totals.",
  stack: "Trends, workouts, and yes/no. A closed section keeps a one-line total.",
  magazine: "A short stat band, best and worst days, small charts, the steps line, and a dense habit index.",
  calendar: "September through December, colored by how much of each day was done, and the habits for the day you tap."
};
VIEWS.forEach(function (view) { view.habitAbout = HABIT_ABOUT[view.id]; });

  var DATA = {
    prints: [
      { id: "ridge", name: "Ridge test", date: "2026-11-02", cat: "Test", status: "Done", grams: 18, hours: 2.4, material: "PLA", color: "Natural", note: "Reference standard. 0.2 mm, four walls." },
      { id: "clips", name: "Cable clips", date: "2026-11-06", cat: "Home", status: "Done", grams: 22, hours: 1.8, material: "PETG", color: "Black", note: "Desk run behind the monitor." },
      { id: "vase", name: "Sunday vase", date: "2026-11-09", cat: "Gift", status: "Done", grams: 86, hours: 7.5, material: "PLA", color: "Sage", note: "Spiral vase, no infill." },
      { id: "knob", name: "Oven knob", date: "2026-11-14", cat: "Home", status: "Done", grams: 14, hours: 1.1, material: "PETG", color: "White", note: "Heat-set insert, M3." },
      { id: "tray", name: "Bit tray", date: "2026-11-18", cat: "Shop", status: "Done", grams: 64, hours: 4.6, material: "PLA", color: "Natural", note: "Grid for the hex bits." },
      { id: "hinge", name: "Hinge proto", date: "2026-11-21", cat: "Test", status: "Done", grams: 31, hours: 3.2, material: "PLA", color: "Orange", note: "Living hinge, 0.4 mm." },
      { id: "hook", name: "Coat hook", date: "2026-11-25", cat: "Home", status: "Done", grams: 48, hours: 3.8, material: "PETG", color: "Black", note: "Two screws into the stud." },
      { id: "dino", name: "Desk dino", date: "2026-11-28", cat: "Gift", status: "Done", grams: 55, hours: 6.2, material: "PLA", color: "Coral", note: "For the niece." },
      { id: "spool", name: "Spool clip", date: "2026-12-02", cat: "Shop", status: "Done", grams: 12, hours: 0.8, material: "PLA", color: "Natural", note: "Keeps the tail from unwinding." },
      { id: "case", name: "SD case", date: "2026-12-04", cat: "Shop", status: "Done", grams: 27, hours: 2.1, material: "PETG", color: "Slate", note: "Six cards, snap lid." },
      { id: "feet", name: "Monitor feet", date: "2026-12-06", cat: "Home", status: "Printing", grams: 40, hours: 3.4, material: "TPU", color: "Black", note: "95A. The second foot is on the bed." },
      { id: "lid", name: "Filament lid", date: "2026-12-08", cat: "Shop", status: "Queued", grams: 36, hours: 2.9, material: "PLA", color: "Natural", note: "Dry-box lid. Waits on a free plate." },
      { id: "tags", name: "Plant tags", date: "2026-12-09", cat: "Gift", status: "Queued", grams: 9, hours: 0.6, material: "PLA", color: "Sage", note: "Names for the windowsill." }
    ],
    spools: [
      { id: "pla-nat", name: "Polymaker PLA", material: "PLA", color: "Natural", left: 640, start: 1000, bought: "2026-10-12" },
      { id: "pla-sage", name: "Bambu PLA", material: "PLA", color: "Sage", left: 410, start: 1000, bought: "2026-10-28" },
      { id: "petg-blk", name: "Atomic PETG", material: "PETG", color: "Black", left: 280, start: 1000, bought: "2026-11-03" },
      { id: "petg-wht", name: "Polymaker PETG", material: "PETG", color: "White", left: 820, start: 1000, bought: "2026-11-11" },
      { id: "tpu", name: "Overture TPU", material: "TPU", color: "Black", left: 910, start: 1000, bought: "2026-12-01" }
    ],
    orders: [
      { id: "o1", vendor: "Printed Solid", date: "2026-10-12", items: "PLA Natural, PLA Sage", total: 46 },
      { id: "o2", vendor: "Atomic", date: "2026-11-03", items: "PETG Black", total: 28 },
      { id: "o3", vendor: "Printed Solid", date: "2026-11-11", items: "PETG White, nozzles", total: 39 },
      { id: "o4", vendor: "Amazon", date: "2026-12-01", items: "TPU Black", total: 24 }
    ]
  };

  var FILAMENT = {
    Natural: "#e6dcc8",
    Black: "#222222",
    Sage: "#7f916f",
    White: "#f3f1ec",
    Orange: "#e07a2f",
    Coral: "#e07a72",
    Slate: "#5d6b73"
  };
  var CATS = ["Test", "Home", "Gift", "Shop"];
  var MATERIALS = ["PLA", "PETG", "TPU"];
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var ICONS = { Test: "cube", Home: "house", Gift: "gift", Shop: "wrench" };

  var ui = {
    view: "scroll",
    filter: "All",
    tab: "jobs",
    job: "feet",
    pane: "list",
    sort: "date",
    dir: "desc",
    stack: "jobs",
    month: "2026-12",
    day: "2026-12-06",
    open: {},
    expandAll: false
  };
var favs = [];
var viewFavs = [];
var paintingPreview = false;
var dataset = "habits";
var api = null;
  var copyTimer = 0;

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function parseDay(iso) {
    var p = iso.split("-");
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }

  function fmt(date) {
    var m = date.getMonth() + 1;
    var d = date.getDate();
    return date.getFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (d < 10 ? "0" : "") + d;
  }

  function pretty(iso) {
    var p = iso.split("-");
    return MONTHS[Number(p[1]) - 1] + " " + Number(p[2]);
  }

  function monthName(ym) {
    return MONTHS[Number(ym.slice(5, 7)) - 1] + " " + ym.slice(0, 4);
  }

  function weekStart(iso) {
    var date = parseDay(iso);
    date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
    return fmt(date);
  }

  function num(n) {
    return String(Math.round(n * 10) / 10);
  }

  function sum(list, key) {
    return list.reduce(function (n, item) { return n + item[key]; }, 0);
  }

  function totals(list) {
    return {
      jobs: list.length,
      grams: sum(list, "grams"),
      hours: Math.round(sum(list, "hours") * 10) / 10
    };
  }

  function filtered() {
    if (ui.filter === "All") return DATA.prints.slice();
    return DATA.prints.filter(function (p) { return p.cat === ui.filter; });
  }

  function jobById(id) {
    for (var i = 0; i < DATA.prints.length; i++) {
      if (DATA.prints[i].id === id) return DATA.prints[i];
    }
    return DATA.prints[0];
  }

  function leadJob() {
    var printing = DATA.prints.filter(function (p) { return p.status === "Printing"; });
    return printing.length ? printing[printing.length - 1] : DATA.prints[DATA.prints.length - 1];
  }

  function progressOf(print) {
    if (print.status === "Done") return 1;
    if (print.status === "Queued") return 0;
    return 0.2;
  }

  function spoolStock() {
    var left = sum(DATA.spools, "left");
    var start = sum(DATA.spools, "start");
    return { left: left, start: start, pct: start ? left / start : 0 };
  }

  function weeksOf(list) {
    if (!list.length) return [];
    var start = parseDay(weekStart(list[0].date));
    var end = weekStart(list[list.length - 1].date);
    var out = [];
    while (fmt(start) <= end) {
      var key = fmt(start);
      var grams = 0;
      list.forEach(function (p) {
        if (weekStart(p.date) === key) grams += p.grams;
      });
      out.push({ label: pretty(key), value: grams });
      start.setDate(start.getDate() + 7);
    }
    return out;
  }

  function byCat(list) {
    return CATS.map(function (cat) {
      var hours = 0;
      list.forEach(function (p) { if (p.cat === cat) hours += p.hours; });
      return { label: cat, value: Math.round(hours * 10) / 10 };
    });
  }

  function byMaterial(list) {
    return MATERIALS.map(function (material) {
      var grams = 0;
      list.forEach(function (p) { if (p.material === material) grams += p.grams; });
      return { label: material, value: grams };
    }).filter(function (slice) { return slice.value > 0; });
  }

  function seriesText(prefix, series, unit) {
    if (!series.length) return prefix + ": nothing in this set.";
    return prefix + ": " + series.map(function (p) { return p.label + " " + num(p.value) + unit; }).join(", ");
  }

  function svgEl(tag, attrs) {
    var node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    Object.keys(attrs).forEach(function (key) { node.setAttribute(key, attrs[key]); });
    return node;
  }

  function chartLine(series) {
    var w = 320;
    var h = 136;
    var left = 16;
    var right = 20;
    var top = 12;
    var bottom = 22;
    var max = 1;
    series.forEach(function (p) { if (p.value > max) max = p.value; });
    var innerW = w - left - right;
    var innerH = h - top - bottom;
    var coords = series.map(function (p, i) {
      var x = left + (series.length < 2 ? innerW / 2 : (i / (series.length - 1)) * innerW);
      var y = top + (1 - p.value / max) * innerH;
      return { x: x, y: y, p: p };
    });
    var line = coords.map(function (c, i) {
      return (i ? "L" : "M") + c.x.toFixed(1) + " " + c.y.toFixed(1);
    }).join(" ");
    var area = line;
    if (coords.length) {
      area += " L" + coords[coords.length - 1].x.toFixed(1) + " " + (top + innerH).toFixed(1) +
        " L" + coords[0].x.toFixed(1) + " " + (top + innerH).toFixed(1) + " Z";
    }
    var svg = svgEl("svg", { viewBox: "0 0 " + w + " " + h, class: "lay-svg", role: "img" });
    svg.appendChild(svgEl("path", { d: area, fill: "var(--accent)", opacity: "0.16" }));
    svg.appendChild(svgEl("path", { d: line, fill: "none", stroke: "var(--accent)", "stroke-width": "2.5", "stroke-linejoin": "round", "stroke-linecap": "round" }));
    coords.forEach(function (c, i) {
      svg.appendChild(svgEl("circle", { cx: c.x.toFixed(1), cy: c.y.toFixed(1), r: "3.5", fill: "var(--surface)", stroke: "var(--accent)", "stroke-width": "2" }));
      var anchor = "middle";
      var x = c.x;
      if (i === 0) { anchor = "start"; x = 2; }
      if (i === coords.length - 1) { anchor = "end"; x = w - 2; }
      var label = svgEl("text", { x: x.toFixed(1), y: String(h - 4), "text-anchor": anchor });
      label.textContent = c.p.label;
      svg.appendChild(label);
    });
    svg.setAttribute("aria-label", seriesText("Filament by week", series, " g"));
    return svg;
  }

  function chartBars(items) {
    var row = 28;
    var w = 320;
    var h = Math.max(items.length, 1) * row + 8;
    var labelW = 54;
    var max = 1;
    items.forEach(function (item) { if (item.value > max) max = item.value; });
    var svg = svgEl("svg", { viewBox: "0 0 " + w + " " + h, class: "lay-svg", role: "img" });
    items.forEach(function (item, i) {
      var y = 8 + i * row;
      var bw = (w - labelW - 46) * (item.value / max);
      var name = svgEl("text", { x: "0", y: String(y + 14) });
      name.textContent = item.label;
      svg.appendChild(name);
      svg.appendChild(svgEl("rect", {
        x: String(labelW),
        y: String(y + 4),
        width: Math.max(bw, item.value ? 2 : 0).toFixed(1),
        height: "12",
        rx: "6",
        fill: "var(--accent)",
        opacity: String(0.45 + (item.value / max) * 0.55)
      }));
      var value = svgEl("text", { x: String(w), y: String(y + 14), "text-anchor": "end" });
      value.textContent = num(item.value);
      svg.appendChild(value);
    });
    svg.setAttribute("aria-label", seriesText("Hours by category", items, " h"));
    return svg;
  }

  function chartDonut(slices) {
    var wrap = el("div", "donut");
    var total = sum(slices, "value") || 1;
    var svg = svgEl("svg", { viewBox: "0 0 120 120", class: "lay-svg donut-svg", role: "img" });
    var circ = 2 * Math.PI * 42;
    var offset = 0;
    slices.forEach(function (slice, i) {
      var frac = slice.value / total;
      var len = Math.max(frac * circ - 2, 0);
      var ring = svgEl("circle", {
        cx: "60",
        cy: "60",
        r: "42",
        fill: "none",
        stroke: "var(--accent)",
        "stroke-width": "14",
        "stroke-dasharray": len.toFixed(2) + " " + (circ - len).toFixed(2),
        "stroke-dashoffset": String(-offset),
        "stroke-linecap": "butt",
        opacity: String(1 - i * 0.28),
        transform: "rotate(-90 60 60)"
      });
      svg.appendChild(ring);
      offset += frac * circ;
    });
    svg.setAttribute("aria-label", seriesText("Grams by material", slices, " g"));
    var face = el("div", "donut-face");
    face.appendChild(svg);
    face.appendChild(el("strong", "donut-total", String(sum(slices, "value"))));
    wrap.appendChild(face);
    var legend = el("ul", "legend");
    slices.forEach(function (slice, i) {
      var li = el("li");
      var sw = el("i");
      sw.style.opacity = String(1 - i * 0.28);
      li.appendChild(sw);
      li.appendChild(document.createTextNode(slice.label + " " + slice.value + " g"));
      legend.appendChild(li);
    });
    wrap.appendChild(legend);
    return wrap;
  }

  function chartGauge(pct, caption) {
    var wrap = el("div", "gauge");
    var svg = svgEl("svg", { viewBox: "0 0 160 96", class: "lay-svg", role: "img" });
    var track = "M 18 78 A 62 62 0 0 1 142 78";
    svg.appendChild(svgEl("path", { d: track, fill: "none", stroke: "var(--border)", "stroke-width": "12", "stroke-linecap": "round", pathLength: "100" }));
    svg.appendChild(svgEl("path", {
      d: track,
      fill: "none",
      stroke: "var(--accent)",
      "stroke-width": "12",
      "stroke-linecap": "round",
      pathLength: "100",
      "stroke-dasharray": Math.round(pct * 100) + " 100"
    }));
    svg.setAttribute("aria-label", caption + ", " + Math.round(pct * 100) + " percent");
    wrap.appendChild(svg);
    wrap.appendChild(el("strong", "gauge-n", Math.round(pct * 100) + "%"));
    wrap.appendChild(el("span", "lay-kicker", caption));
    return wrap;
  }

  function chartSpark(values, label) {
    var w = 280;
    var h = 48;
    var max = 1;
    values.forEach(function (n) { if (n > max) max = n; });
    var pts = values.map(function (n, i) {
      var x = values.length < 2 ? w / 2 : (i / (values.length - 1)) * (w - 8) + 4;
      var y = 6 + (1 - n / max) * (h - 14);
      return x.toFixed(1) + "," + y.toFixed(1);
    }).join(" ");
    var svg = svgEl("svg", { viewBox: "0 0 " + w + " " + h, class: "lay-svg spark", role: "img" });
    svg.appendChild(svgEl("polyline", { points: pts, fill: "none", stroke: "var(--accent)", "stroke-width": "2.5", "stroke-linejoin": "round", "stroke-linecap": "round" }));
    svg.setAttribute("aria-label", label);
    return svg;
  }

  function meter(pct) {
    var bar = el("span", "meter");
    var fill = el("span", "meter-fill");
    fill.style.width = Math.round(Math.max(0, Math.min(1, pct)) * 100) + "%";
    bar.appendChild(fill);
    return bar;
  }

  function icon(name) {
    var paths = {
      cube: '<path d="M12 3 20 7.5v9L12 21 4 16.5v-9L12 3z"/><path d="M12 12 20 7.5M12 12v9M12 12 4 7.5"/>',
      house: '<path d="M4 11.5 12 4l8 7.5"/><path d="M7 10.5V20h10v-9.5"/>',
      gift: '<rect x="4" y="11" width="16" height="9" rx="1"/><path d="M4 11h16M12 11v9M12 11c-2 0-4-2-3-4s4 1 3 4zM12 11c2 0 4-2 3-4s-4 1-3 4z"/>',
      wrench: '<path d="M14.5 6.5a3.5 3.5 0 0 0-4.8 4.6L4 16.8 7.2 20l5.7-5.7a3.5 3.5 0 0 0 4.6-4.8L15 12l-3-3 2.5-2.5z"/>',
      spool: '<ellipse cx="12" cy="7" rx="6" ry="2.5"/><path d="M6 7v10c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V7"/>'
    };
    var wrap = document.createElement("span");
    wrap.innerHTML = '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">' + paths[name] + "</svg>";
    return wrap.firstChild;
  }

  function stillLife() {
    var wrap = document.createElement("span");
    wrap.innerHTML = '<svg viewBox="0 0 160 88" class="lay-art" aria-hidden="true"><rect x="8" y="62" width="144" height="8" rx="2" fill="currentColor" opacity="0.18"/><path d="M78 62c0-16 5-24 8-32 3 8 8 16 8 32z" fill="currentColor"/><rect x="28" y="42" width="24" height="20" rx="2" fill="currentColor" opacity="0.35"/><circle cx="122" cy="50" r="12" fill="currentColor" opacity="0.45"/></svg>';
    return wrap.firstChild;
  }

  function figure(caption, node) {
    var fig = el("figure", "lay-fig");
    var cap = el("figcaption", "lay-kicker", caption);
    fig.appendChild(cap);
    fig.appendChild(node);
    return fig;
  }

  function jobFace(print) {
    var row = el("div", "lay-job");
    var mark = el("span", "lay-icon");
    mark.appendChild(icon(ICONS[print.cat] || "cube"));
    var copy = el("div", "lay-job-copy");
    copy.appendChild(el("strong", null, print.name));
    copy.appendChild(el("span", null, pretty(print.date) + " · " + print.cat + " · " + print.material));
    var stat = el("div", "lay-job-stat");
    stat.appendChild(el("b", null, print.grams + " g"));
    stat.appendChild(el("span", "lay-status", print.status));
    row.appendChild(mark);
    row.appendChild(copy);
    row.appendChild(stat);
    return row;
  }

  function spoolRow(spool) {
    var row = el("div", "lay-spool");
    var dot = el("i", "swatch-dot");
    dot.style.background = FILAMENT[spool.color] || "var(--accent)";
    var copy = el("div", "lay-job-copy");
    copy.appendChild(el("strong", null, spool.name));
    copy.appendChild(el("span", null, spool.color + " " + spool.material + " · bought " + pretty(spool.bought)));
    copy.appendChild(meter(spool.left / spool.start));
    var stat = el("div", "lay-job-stat");
    stat.appendChild(el("b", null, spool.left + " g"));
    row.appendChild(dot);
    row.appendChild(copy);
    row.appendChild(stat);
    return row;
  }

  function orderRow(order) {
    var row = el("div", "lay-job");
    var mark = el("span", "lay-icon");
    mark.appendChild(icon("spool"));
    var copy = el("div", "lay-job-copy");
    copy.appendChild(el("strong", null, order.vendor));
    copy.appendChild(el("span", null, pretty(order.date) + " · " + order.items));
    var stat = el("div", "lay-job-stat");
    stat.appendChild(el("b", null, "$" + order.total));
    row.appendChild(mark);
    row.appendChild(copy);
    row.appendChild(stat);
    return row;
  }

  function kpi(label, value, unit) {
    var box = el("div", "lay-kpi");
    box.appendChild(el("span", "lay-kicker", label));
    var line = el("div", "lay-kpi-line");
    line.appendChild(el("strong", "lay-kpi-n", value));
    if (unit) line.appendChild(el("span", "lay-unit", unit));
    box.appendChild(line);
    return box;
  }

  function chips(current, options, onPick) {
    var row = el("div", "lay-chips");
    options.forEach(function (option) {
      var button = el("button", "chip" + (option === current ? " is-on" : ""), option);
      button.type = "button";
      button.setAttribute("aria-pressed", option === current ? "true" : "false");
      button.addEventListener("click", function () { onPick(option); });
      row.appendChild(button);
    });
    return row;
  }

  function heartMarkup(on) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.2s-6.6-4.1-6.6-8.4A3.7 3.7 0 0 1 12 9a3.7 3.7 0 0 1 6.6 2.8c0 4.3-6.6 8.4-6.6 8.4z" fill="' +
      (on ? "currentColor" : "none") + '" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>';
  }

  function viewById(id) {
    for (var i = 0; i < VIEWS.length; i++) if (VIEWS[i].id === id) return VIEWS[i];
    return VIEWS[0];
  }

  var PARTS = {};

  function define(viewId, partId, name, about, draw) {
    PARTS[viewId + ":" + partId] = { view: viewId, id: partId, name: name, about: about, draw: draw };
  }

function usingHabits() {
  return dataset === "habits";
}

function partLabel(meta) {
  return usingHabits() && meta.habitName ? meta.habitName : meta.name;
}

function partAbout(meta) {
  return usingHabits() && meta.habitAbout ? meta.habitAbout : meta.about;
}

function partDraw(meta) {
  if (usingHabits() && meta.drawHabit) return meta.drawHabit;
  return meta.draw;
}

function viewAbout(view) {
  return usingHabits() && view.habitAbout ? view.habitAbout : view.about;
}

function slot(host, viewId, partId) {
  var key = viewId + ":" + partId;
  var meta = PARTS[key];
  if (!meta || !partDraw(meta)) return null;
  var on = favs.indexOf(key) >= 0;
  var wrap = el("div", "part" + (on ? " is-faved" : ""));
  wrap.dataset.part = key;
  if (usingHabits() && meta.tile) {
    meta.tile.split(/\s+/).forEach(function (cls) { if (cls) wrap.classList.add(cls); });
  }
  var body = el("div", "part-body");
  partDraw(meta)(body);
  var button = el("button", "fav" + (on ? " is-on" : ""));
  button.type = "button";
  button.innerHTML = heartMarkup(on);
  button.setAttribute("aria-pressed", on ? "true" : "false");
  button.setAttribute("aria-label", (on ? "Unfavorite " : "Favorite ") + partLabel(meta) + ", " + viewById(viewId).name);
  button.addEventListener("click", function (event) {
    event.stopPropagation();
    toggleFav(key);
  });
  wrap.appendChild(body);
  if (!paintingPreview) wrap.appendChild(button);
  else wrap.classList.add("is-bare");
  host.appendChild(wrap);
  return wrap;
}

function defineHabit(viewId, partId, name, about, draw, tile) {
  var key = viewId + ":" + partId;
  var meta = PARTS[key];
  if (!meta) {
    meta = { view: viewId, id: partId, name: name, about: about, draw: draw };
    PARTS[key] = meta;
  }
  meta.drawHabit = draw;
  meta.habitName = name;
  meta.habitAbout = about;
  if (tile) meta.tile = tile;
}

  function toggleViewFav(id) {
    if (!VIEW_IDS[id]) return;
    var next = viewFavs.slice();
    var at = next.indexOf(id);
    if (at >= 0) next.splice(at, 1);
    else next.push(id);
    viewFavs = next;
    api.setViewFavs(next.slice());
    paint();
  }

  function toggleFav(key) {
    var next = favs.slice();
    var at = next.indexOf(key);
    if (at >= 0) next.splice(at, 1);
    else next.push(key);
    favs = next;
    api.setFavs(next.slice());
    paint();
  }

  function sortedPrints() {
    var list = DATA.prints.slice();
    var dir = ui.dir === "asc" ? 1 : -1;
    list.sort(function (a, b) {
      var av = a[ui.sort];
      var bv = b[ui.sort];
      if (av < bv) return -1 * dir;
      if (av > bv) return 1 * dir;
      return 0;
    });
    return list;
  }

  function showMonth(ym) {
    ui.month = ym;
    if (ui.day.slice(0, 7) !== ym) {
      var withJob = monthCells(ym).filter(function (cell) { return cell && cell.grams; });
      ui.day = withJob.length ? withJob[0].iso : ym + "-01";
    }
    paint();
  }

  function monthCells(ym) {
    var year = Number(ym.slice(0, 4));
    var month = Number(ym.slice(5, 7)) - 1;
    var first = new Date(year, month, 1);
    var pad = (first.getDay() + 6) % 7;
    var days = new Date(year, month + 1, 0).getDate();
    var cells = [];
    var i;
    for (i = 0; i < pad; i++) cells.push(null);
    for (var day = 1; day <= days; day++) {
      var iso = fmt(new Date(year, month, day));
      var grams = 0;
      var jobs = [];
      DATA.prints.forEach(function (p) {
        if (p.date === iso) {
          grams += p.grams;
          jobs.push(p);
        }
      });
      cells.push({ iso: iso, day: day, grams: grams, jobs: jobs });
    }
    return cells;
  }

  function recentWeeks() {
    var end = parseDay("2026-12-09");
    end.setDate(end.getDate() - ((end.getDay() + 6) % 7));
    var start = new Date(end.getTime());
    start.setDate(start.getDate() - 21);
    var cells = [];
    var cursor = new Date(start.getTime());
    while (fmt(cursor) <= "2026-12-13") {
      var iso = fmt(cursor);
      var grams = 0;
      DATA.prints.forEach(function (p) { if (p.date === iso) grams += p.grams; });
      cells.push({ iso: iso, day: cursor.getDate(), grams: grams, jobs: [] });
      cursor.setDate(cursor.getDate() + 1);
    }
    return cells;
  }

  function renderHeat(parent, cells, interactive) {
    var max = 1;
    cells.forEach(function (cell) { if (cell && cell.grams > max) max = cell.grams; });
    var grid = el("div", "heat");
    ["M", "T", "W", "T", "F", "S", "S"].forEach(function (letter) {
      grid.appendChild(el("span", "heat-dow", letter));
    });
    cells.forEach(function (cell) {
      if (!cell) {
        grid.appendChild(el("span", "heat-pad"));
        return;
      }
      var node = interactive ? el("button", "heat-day") : el("span", "heat-day");
      if (interactive) {
        node.type = "button";
        node.setAttribute("aria-pressed", cell.iso === ui.day ? "true" : "false");
        node.setAttribute("aria-label", pretty(cell.iso) + (cell.grams ? ", " + cell.grams + " grams" : ", no print"));
        node.addEventListener("click", function () {
          ui.day = cell.iso;
          paint();
        });
      }
      if (cell.iso === ui.day && interactive) node.classList.add("is-on");
      var wash = el("i");
      wash.style.opacity = cell.grams ? String(0.2 + (cell.grams / max) * 0.8) : "0";
      node.appendChild(wash);
      node.appendChild(el("span", null, String(cell.day)));
      grid.appendChild(node);
    });
    parent.appendChild(grid);
  }

  define("scroll", "header", "Page header", "A kicker, a title, and one summary line at the top of a long page.", function (body) {
    body.appendChild(el("span", "lay-kicker", "Snyder Ave · Nov 2 – Dec 9"));
    body.appendChild(el("h3", "lay-title", "Bench log"));
    body.appendChild(el("p", "lay-deck", "Print jobs, the spools they came off, and the orders that filled the rack."));
  });
  define("scroll", "filter", "Filter bar", "Chips that narrow the jobs without leaving the page.", function (body) {
    body.appendChild(chips(ui.filter, ["All"].concat(CATS), function (cat) {
      ui.filter = cat;
      paint();
    }));
  });
  define("scroll", "kpis", "Summary strip", "Three totals in a row: jobs, grams, and hours.", function (body) {
    var t = totals(filtered());
    var row = el("div", "kpi-row cols-3");
    row.appendChild(kpi("Jobs", String(t.jobs)));
    row.appendChild(kpi("Filament", String(t.grams), "g"));
    row.appendChild(kpi("Time", num(t.hours), "h"));
    body.appendChild(row);
  });
  define("scroll", "line", "Grams line", "A line chart of filament used, one point per week.", function (body) {
    var series = weeksOf(filtered());
    body.appendChild(series.length ? figure("Grams by week", chartLine(series)) : el("p", "lay-deck", "No jobs in this filter."));
  });
  define("scroll", "jobs", "Job cards", "Full-width cards, one job after another, as you scroll.", function (body) {
    var list = el("div", "lay-stack");
    filtered().forEach(function (print) {
      var card = el("article", "lay-card");
      card.appendChild(jobFace(print));
      list.appendChild(card);
    });
    body.appendChild(list);
  });
  define("scroll", "spools", "Spool list", "Rows that show how much filament is left on each spool.", function (body) {
    body.appendChild(el("h3", "lay-sub", "On the rack"));
    var list = el("div", "lay-stack");
    DATA.spools.forEach(function (spool) {
      var card = el("article", "lay-card");
      card.appendChild(spoolRow(spool));
      list.appendChild(card);
    });
    body.appendChild(list);
  });

  define("tabs", "tabbar", "Tab bar", "Jobs, Spools, and Spend stay put while the page under them swaps.", function (body) {
    var row = el("div", "lay-tabs");
    row.setAttribute("role", "tablist");
    [["jobs", "Jobs"], ["spools", "Spools"], ["spend", "Spend"]].forEach(function (pair) {
      var button = el("button", "lay-tab" + (ui.tab === pair[0] ? " is-on" : ""), pair[1]);
      button.type = "button";
      button.setAttribute("role", "tab");
      button.setAttribute("aria-selected", ui.tab === pair[0] ? "true" : "false");
      button.addEventListener("click", function () {
        ui.tab = pair[0];
        paint();
      });
      row.appendChild(button);
    });
    body.appendChild(row);
  });
  define("tabs", "header", "Tab header", "A short title for whichever tab is open.", function (body) {
    var titles = { jobs: "Jobs on the bench", spools: "Filament on hand", spend: "Spool orders" };
    body.appendChild(el("h3", "lay-title", titles[ui.tab]));
  });
  define("tabs", "bar", "Hours bar", "A horizontal bar chart of print hours by category.", function (body) {
    body.appendChild(figure("Hours by category", chartBars(byCat(DATA.prints))));
  });
  define("tabs", "gauge", "Spool gauge", "A gauge of filament left across the spools.", function (body) {
    var stock = spoolStock();
    body.appendChild(figure("Filament left", chartGauge(stock.pct, stock.left + " g of " + stock.start + " g")));
  });
  define("tabs", "spark", "Spend sparkline", "A sparkline of what the filament orders cost.", function (body) {
    body.appendChild(figure("Order totals", chartSpark(DATA.orders.map(function (o) { return o.total; }), "Order totals, " + DATA.orders.map(function (o) { return "$" + o.total; }).join(", "))));
  });
  define("tabs", "list", "Tab list", "The list that belongs to the open tab: jobs, spools, or orders.", function (body) {
    var list = el("div", "lay-stack");
    if (ui.tab === "spools") {
      DATA.spools.forEach(function (spool) {
        var card = el("article", "lay-card");
        card.appendChild(spoolRow(spool));
        list.appendChild(card);
      });
    } else if (ui.tab === "spend") {
      DATA.orders.forEach(function (order) {
        var card = el("article", "lay-card");
        card.appendChild(orderRow(order));
        list.appendChild(card);
      });
    } else {
      DATA.prints.forEach(function (print) {
        var card = el("article", "lay-card");
        card.appendChild(jobFace(print));
        list.appendChild(card);
      });
    }
    body.appendChild(list);
  });

  function benchLine(name, mid, last) {
    var row = el("div", "t-row");
    row.appendChild(el("span", "t-name", name));
    row.appendChild(el("span", "t-spark"));
    row.appendChild(el("span", "t-num", mid || ""));
    row.appendChild(el("span", "t-num", ""));
    row.appendChild(el("span", "t-last", last));
    return row;
  }
  define("thin", "metrics", "Totals", "Jobs, grams, and hours, one per row.", function (body) {
    var t = totals(DATA.prints);
    var list = el("div", "t-list");
    list.appendChild(benchLine("Jobs", "", String(DATA.prints.length)));
    list.appendChild(benchLine("Grams", "", num(t.grams) + " g"));
    list.appendChild(benchLine("Hours", "", num(t.hours) + " h"));
    body.appendChild(list);
  });
  define("thin", "rows", "Jobs", "One job per hairline row.", function (body) {
    var list = el("div", "t-list");
    DATA.prints.forEach(function (print) {
      list.appendChild(benchLine(print.name, print.grams + " g", print.status));
    });
    body.appendChild(list);
  });
  define("expand", "bar", "Expand", "Open every job, or close them.", function (body) {
    var bar = el("div", "x-bar");
    var all = el("button", ui.expandAll ? "is-on" : "", "Expand all");
    all.type = "button";
    all.addEventListener("click", function () {
      ui.expandAll = true;
      DATA.prints.forEach(function (print) { ui.open[print.id] = true; });
      paint();
    });
    var none = el("button", ui.expandAll ? "" : "is-on", "Collapse all");
    none.type = "button";
    none.addEventListener("click", function () {
      ui.expandAll = false;
      ui.open = {};
      paint();
    });
    bar.appendChild(all);
    bar.appendChild(none);
    body.appendChild(bar);
  });
  define("expand", "rows", "Jobs", "Tap a job to open its note.", function (body) {
    var list = el("div", "t-list");
    DATA.prints.forEach(function (print) {
      var wrap = el("div", "t-item" + (ui.open[print.id] ? " is-open" : ""));
      var button = el("button", "t-row");
      button.type = "button";
      button.appendChild(el("span", "t-name", print.name));
      button.appendChild(el("span", "t-spark"));
      button.appendChild(el("span", "t-num", print.grams + " g"));
      button.appendChild(el("span", "t-num", num(print.hours) + " h"));
      button.appendChild(el("span", "t-last", print.status));
      button.addEventListener("click", function () {
        ui.open[print.id] = !ui.open[print.id];
        if (!ui.open[print.id]) ui.expandAll = false;
        paint();
      });
      wrap.appendChild(button);
      if (ui.open[print.id]) {
        var panel = el("div", "x-panel");
        panel.appendChild(el("p", "h-note", print.cat + " · " + print.material + " · " + print.color + " · " + pretty(print.date)));
        panel.appendChild(el("p", "h-note", print.note));
        wrap.appendChild(panel);
      }
      list.appendChild(wrap);
    });
    body.appendChild(list);
  });

  define("bento", "hero", "Hero card", "A large card for the newest job, with an icon and the key numbers.", function (body) {
    var print = leadJob();
    var card = el("article", "lay-hero");
    card.appendChild(stillLife());
    card.appendChild(el("span", "lay-kicker", "On the printer"));
    card.appendChild(el("h3", "lay-title", print.name));
    card.appendChild(el("p", "lay-deck", print.grams + " g · " + num(print.hours) + " h · " + print.material));
    body.appendChild(card);
  });
  define("bento", "kpi", "KPI tile", "One total, in big type, in a small tile.", function (body) {
    body.appendChild(kpi("This log", String(totals(DATA.prints).grams), "g"));
  });
  define("bento", "spark", "Spark tile", "A sparkline of weekly grams inside a tile.", function (body) {
    var series = weeksOf(DATA.prints);
    var card = el("div", "lay-kpi");
    card.appendChild(el("span", "lay-kicker", "By week"));
    card.appendChild(chartSpark(series.map(function (p) { return p.value; }), seriesText("Weekly grams", series, " g")));
    body.appendChild(card);
  });
  define("bento", "donut", "Donut tile", "A donut of material share inside a tile.", function (body) {
    var card = el("div", "lay-card");
    card.appendChild(el("span", "lay-kicker", "Materials"));
    card.appendChild(chartDonut(byMaterial(DATA.prints)));
    body.appendChild(card);
  });
  define("bento", "heat", "Heat tile", "A small calendar of print days inside a tile.", function (body) {
    var card = el("div", "lay-card");
    card.appendChild(el("span", "lay-kicker", "Print days"));
    renderHeat(card, recentWeeks(), false);
    body.appendChild(card);
  });
  define("bento", "card", "Job card", "A compact card for the next job waiting in the queue.", function (body) {
    var queued = DATA.prints.filter(function (p) { return p.status === "Queued"; })[0];
    var card = el("article", "lay-card");
    card.appendChild(jobFace(queued));
    body.appendChild(card);
  });

  define("table", "bars", "Hours bars", "A bar chart of hours by category, sitting above the rows.", function (body) {
    body.appendChild(figure("Hours by category", chartBars(byCat(DATA.prints))));
  });
  define("table", "sort", "Sort header", "Column titles you tap to sort the same jobs.", function (body) {
    var row = el("div", "lay-sort");
    row.setAttribute("role", "row");
    [["name", "Job"], ["date", "Date"], ["grams", "g"], ["hours", "h"], ["status", "Status"]].forEach(function (pair) {
      var button = el("button", ui.sort === pair[0] ? "is-on" : "", pair[1] + (ui.sort === pair[0] ? (ui.dir === "asc" ? " ↑" : " ↓") : ""));
      button.type = "button";
      button.setAttribute("aria-label", "Sort by " + pair[1] + (ui.sort === pair[0] ? (ui.dir === "asc" ? ", ascending" : ", descending") : ""));
      button.addEventListener("click", function () {
        if (ui.sort === pair[0]) ui.dir = ui.dir === "asc" ? "desc" : "asc";
        else {
          ui.sort = pair[0];
          ui.dir = pair[0] === "name" || pair[0] === "status" ? "asc" : "desc";
        }
        paint();
      });
      row.appendChild(button);
    });
    body.appendChild(row);
  });
  define("table", "table", "Dense table", "One row per job, packed tight: name, date, grams, hours, and status.", function (body) {
    var wrap = el("div", "lay-table");
    sortedPrints().forEach(function (print) {
      var row = el("div", "lay-tr");
      row.appendChild(el("span", null, print.name));
      row.appendChild(el("span", null, pretty(print.date)));
      row.appendChild(el("span", null, String(print.grams)));
      row.appendChild(el("span", null, num(print.hours)));
      row.appendChild(el("span", null, print.status));
      wrap.appendChild(row);
    });
    body.appendChild(wrap);
  });

  define("timeline", "header", "Timeline header", "The date range and a total, above the rail.", function (body) {
    var t = totals(DATA.prints);
    body.appendChild(el("span", "lay-kicker", "Nov 2 – Dec 9"));
    body.appendChild(el("h3", "lay-title", t.grams + " g across " + t.jobs + " jobs"));
  });
  define("timeline", "spark", "Week sparkline", "A thin sparkline of grams per week.", function (body) {
    var series = weeksOf(DATA.prints);
    body.appendChild(figure("Grams by week", chartSpark(series.map(function (p) { return p.value; }), seriesText("Weekly grams", series, " g"))));
  });
  define("timeline", "rail", "Timeline", "Jobs on a vertical rail, newest first, with the date on the line.", function (body) {
    var rail = el("ol", "rail");
    DATA.prints.slice().reverse().forEach(function (print) {
      var item = el("li", "rail-item");
      item.appendChild(el("span", "lay-kicker", pretty(print.date)));
      item.appendChild(el("strong", null, print.name));
      item.appendChild(el("span", null, print.grams + " g · " + print.status));
      rail.appendChild(item);
    });
    body.appendChild(rail);
  });

  define("dashboard", "header", "Dashboard header", "A title and the date span above the numbers.", function (body) {
    body.appendChild(el("span", "lay-kicker", "Snyder Ave"));
    body.appendChild(el("h3", "lay-title", "Bench"));
    body.appendChild(el("p", "lay-deck", "Nov 2 – Dec 9"));
  });
  define("dashboard", "kpis", "KPI tiles", "Four tiles: jobs, grams, hours, and filament still on the spools.", function (body) {
    var t = totals(DATA.prints);
    var stock = spoolStock();
    var row = el("div", "kpi-row");
    row.appendChild(kpi("Jobs", String(t.jobs)));
    row.appendChild(kpi("Printed", String(t.grams), "g"));
    row.appendChild(kpi("Hours", num(t.hours)));
    row.appendChild(kpi("Left", String(stock.left), "g"));
    body.appendChild(row);
  });
  define("dashboard", "line", "Grams line", "A line chart of filament used by week.", function (body) {
    var series = weeksOf(DATA.prints);
    body.appendChild(figure("Grams by week", chartLine(series)));
  });
  define("dashboard", "donut", "Material donut", "A donut of grams by PLA, PETG, and TPU.", function (body) {
    body.appendChild(figure("By material", chartDonut(byMaterial(DATA.prints))));
  });
  define("dashboard", "bar", "Category bars", "Bars of print hours by Test, Home, Gift, and Shop.", function (body) {
    body.appendChild(figure("Hours by category", chartBars(byCat(DATA.prints))));
  });
  define("dashboard", "gauge", "Filament gauge", "A gauge of how much of the spools is left.", function (body) {
    var stock = spoolStock();
    body.appendChild(figure("Still on the rack", chartGauge(stock.pct, stock.left + " g left")));
  });

  define("stack", "header", "Stack header", "A title for the page of stacked sections.", function (body) {
    body.appendChild(el("span", "lay-kicker", "One page"));
    body.appendChild(el("h3", "lay-title", "Open a section"));
    body.appendChild(el("p", "lay-deck", "Jobs, spools, and spend. Opening one closes the others."));
  });
  function stackSection(id, title, about, drawInner) {
    define("stack", id, title, about, function (body) {
      var open = ui.stack === id;
      var button = el("button", "acc", "");
      button.type = "button";
      button.setAttribute("aria-expanded", open ? "true" : "false");
      button.appendChild(el("span", null, title));
      button.appendChild(el("span", "acc-mark", open ? "–" : "+"));
      button.addEventListener("click", function () {
        ui.stack = id;
        paint();
      });
      body.appendChild(button);
      if (open) {
        var panel = el("div", "acc-panel");
        drawInner(panel);
        body.appendChild(panel);
      }
    });
  }
  stackSection("jobs", "Jobs section", "A section that opens onto the hours bar chart. The others close.", function (panel) {
    panel.appendChild(figure("Hours by category", chartBars(byCat(DATA.prints))));
  });
  stackSection("spools", "Spools section", "A section that opens onto the filament gauge.", function (panel) {
    var stock = spoolStock();
    panel.appendChild(figure("Filament left", chartGauge(stock.pct, stock.left + " g of " + stock.start + " g")));
  });
  stackSection("spend", "Spend section", "A section that opens onto the spend sparkline.", function (panel) {
    panel.appendChild(figure("Order totals", chartSpark(DATA.orders.map(function (o) { return o.total; }), "Order totals")));
    DATA.orders.forEach(function (order) {
      var card = el("article", "lay-card");
      card.appendChild(orderRow(order));
      panel.appendChild(card);
    });
  });

  define("magazine", "hero", "Hero", "A full-width opening: big title, a still life, and the job on the printer.", function (body) {
    var print = leadJob();
    var hero = el("article", "mag-hero");
    hero.appendChild(stillLife());
    hero.appendChild(el("span", "lay-kicker", "Bench log"));
    hero.appendChild(el("h3", "mag-title", print.name));
    hero.appendChild(el("p", "lay-deck", print.note));
    body.appendChild(hero);
  });
  define("magazine", "deck", "Deck", "A short paragraph under the hero that sets up the log.", function (body) {
    body.appendChild(el("p", "lay-deck mag-deck", "Thirteen jobs from the first ridge test to the plant tags still in the queue. Same printer, three materials, one rack of spools."));
  });
  define("magazine", "stats", "Pull stats", "Three large figures in a row, like a magazine pull-quote.", function (body) {
    var t = totals(DATA.prints);
    var row = el("div", "kpi-row cols-3 mag-stats");
    row.appendChild(kpi("Printed", String(t.grams), "g"));
    row.appendChild(kpi("Hours", num(t.hours)));
    row.appendChild(kpi("Orders", "$" + sum(DATA.orders, "total")));
    body.appendChild(row);
  });
  define("magazine", "line", "Chart feature", "The weekly grams chart treated as a figure, with a caption.", function (body) {
    var series = weeksOf(DATA.prints);
    var fig = figure("The busy weeks were the vase and the coat hook.", chartLine(series));
    body.appendChild(fig);
  });
  define("magazine", "cards", "Also on the bench", "A short row of the other recent jobs under the feature.", function (body) {
    var lead = leadJob();
    var row = el("div", "lay-stack");
    DATA.prints.filter(function (p) { return p.id !== lead.id; }).slice(-3).reverse().forEach(function (print) {
      var card = el("article", "lay-card");
      card.appendChild(jobFace(print));
      row.appendChild(card);
    });
    body.appendChild(row);
  });

  define("calendar", "nav", "Month bar", "The month name, with previous and next.", function (body) {
    var bar = el("div", "month-bar");
    var months = ["2026-11", "2026-12"];
    var index = months.indexOf(ui.month);
    var prev = el("button", "lay-nav", "Prev");
    prev.type = "button";
    prev.setAttribute("aria-label", "Previous month");
    prev.disabled = index <= 0;
    prev.addEventListener("click", function () { showMonth(months[index - 1]); });
    var next = el("button", "lay-nav", "Next");
    next.type = "button";
    next.setAttribute("aria-label", "Next month");
    next.disabled = index >= months.length - 1;
    next.addEventListener("click", function () { showMonth(months[index + 1]); });
    bar.appendChild(prev);
    bar.appendChild(el("strong", null, monthName(ui.month)));
    bar.appendChild(next);
    body.appendChild(bar);
  });
  define("calendar", "heat", "Calendar", "A month grid. Days with a print are filled by how much filament they used.", function (body) {
    var card = el("div", "lay-card");
    renderHeat(card, monthCells(ui.month), true);
    card.appendChild(el("p", "lay-hint", "Darker days used more filament."));
    body.appendChild(card);
  });
  define("calendar", "day", "Day list", "The jobs on the day you tap.", function (body) {
    var jobs = DATA.prints.filter(function (p) { return p.date === ui.day; });
    body.appendChild(el("h3", "lay-sub", pretty(ui.day)));
    if (!jobs.length) {
      body.appendChild(el("p", "lay-deck", "Nothing printed this day."));
      return;
    }
    var list = el("div", "lay-stack");
    jobs.forEach(function (print) {
      var card = el("article", "lay-card");
      card.appendChild(jobFace(print));
      list.appendChild(card);
    });
    body.appendChild(list);
  });

function drawScroll(host) {
  ["header", "filter", "kpis", "line"].forEach(function (id) { slot(host, "scroll", id); });
  if (usingHabits()) slot(host, "scroll", "weeks");
  ["jobs", "spools"].forEach(function (id) { slot(host, "scroll", id); });
}
function drawTabs(host) {
  slot(host, "tabs", "tabbar");
  if (usingHabits()) {
    var tab = global.HabitViews ? HabitViews.tab() : "pinned";
    if (tab === "trends") slot(host, "tabs", "spark");
    else if (tab === "work") slot(host, "tabs", "bar");
    else if (tab === "yes") slot(host, "tabs", "gauge");
    else slot(host, "tabs", "list");
    return;
  }
  slot(host, "tabs", "header");
  if (ui.tab === "jobs") slot(host, "tabs", "bar");
  if (ui.tab === "spools") slot(host, "tabs", "gauge");
  if (ui.tab === "spend") slot(host, "tabs", "spark");
  slot(host, "tabs", "list");
}
function drawThin(host) {
  var list = el("div", "t-board");
  slot(list, "thin", "metrics");
  slot(list, "thin", "rows");
  host.appendChild(list);
}
function drawExpand(host) {
  var list = el("div", "t-board");
  slot(list, "expand", "bar");
  if (usingHabits()) slot(list, "expand", "metrics");
  slot(list, "expand", "rows");
  host.appendChild(list);
}
function drawBento(host) {
  var grid = el("div", "bento");
  var ids = usingHabits()
    ? ["score", "sleep", "weight", "water", "line", "donut", "heat", "week", "month", "best", "worst", "kpi", "streak", "done", "spark", "hero", "work", "pinned", "card"]
    : ["hero", "kpi", "spark", "donut", "heat", "card"];
  ids.forEach(function (id) { slot(grid, "bento", id); });
  host.appendChild(grid);
}
  function drawTable(host) {
    ["bars", "sort", "table"].forEach(function (id) { slot(host, "table", id); });
  }
  function drawTimeline(host) {
    ["header", "spark", "rail"].forEach(function (id) { slot(host, "timeline", id); });
  }
  function drawDashboard(host) {
    ["header", "kpis", "line", "donut", "bar", "gauge"].forEach(function (id) { slot(host, "dashboard", id); });
  }
  function drawStack(host) {
    ["header", "jobs", "spools", "spend"].forEach(function (id) { slot(host, "stack", id); });
  }
  function drawMagazine(host) {
    ["hero", "deck", "stats", "line", "cards"].forEach(function (id) { slot(host, "magazine", id); });
  }
  function drawCalendar(host) {
    ["nav", "heat", "day"].forEach(function (id) { slot(host, "calendar", id); });
  }

  var DRAW = {
    scroll: drawScroll,
    tabs: drawTabs,
    thin: drawThin,
    expand: drawExpand,
    bento: drawBento,
    table: drawTable,
    timeline: drawTimeline,
    dashboard: drawDashboard,
    stack: drawStack,
    magazine: drawMagazine,
    calendar: drawCalendar
  };

  function applySkin() {
    var sample = api.sample;
    var skin = api.skin;
    ["paper", "accent", "density", "corners", "type", "lift", "scheme"].forEach(function (key) {
      if (sample.dataset[key]) skin.dataset[key] = sample.dataset[key];
    });
    ["--bg", "--surface", "--ink", "--muted", "--border", "--accent", "--accent-soft", "--on-accent", "--accent-text", "--radius", "--card-shadow"].forEach(function (name) {
      var value = sample.style.getPropertyValue(name);
      if (value) skin.style.setProperty(name, value);
    });
skin.style.fontFamily = sample.style.fontFamily || "";
  skin.dataset.set = dataset;
}

  function paintPicker() {
    Array.prototype.forEach.call(api.picker.children, function (wrap) {
      var id = wrap.dataset.view;
      var on = id === ui.view;
      var liked = viewFavs.indexOf(id) >= 0;
      var view = viewById(id);
      wrap.classList.toggle("is-on", on);
      var radio = wrap.querySelector(".layout-pick");
      radio.setAttribute("aria-checked", on ? "true" : "false");
      var heart = wrap.querySelector(".layout-heart");
      heart.classList.toggle("is-on", liked);
      heart.innerHTML = heartMarkup(liked);
      heart.setAttribute("aria-pressed", liked ? "true" : "false");
      heart.setAttribute("aria-label", (liked ? "Unfavorite the " : "Favorite the ") + view.name + " layout");
    });
  }

  function viewHead() {
    var view = viewById(ui.view);
    var liked = viewFavs.indexOf(ui.view) >= 0;
    var head = el("div", "layout-view-head");
    head.appendChild(el("h3", "layout-view-name", view.name));
    var heart = el("button", "fav" + (liked ? " is-on" : ""));
    heart.type = "button";
    heart.innerHTML = heartMarkup(liked);
    heart.setAttribute("aria-pressed", liked ? "true" : "false");
    heart.setAttribute("aria-label", (liked ? "Unfavorite the " : "Favorite the ") + view.name + " layout");
    heart.addEventListener("click", function () { toggleViewFav(ui.view); });
    head.appendChild(heart);
    return head;
  }

  function likedParts() {
    return favs.filter(function (key) { return PARTS[key]; });
  }

  function likedViews() {
    return viewFavs.filter(function (id) { return VIEW_IDS[id]; });
  }

  function paintViewFavs(tray) {
    var mine = likedViews();
    if (!mine.length) return;
    var group = el("section", "fav-group");
    group.appendChild(el("h4", "fav-view", "Liked layouts"));
    mine.forEach(function (id) {
      var view = viewById(id);
      var item = el("article", "fav-item");
      var preview = el("div", "fav-preview fav-preview-view");
      preview.setAttribute("aria-hidden", "true");
      var inner = el("div", "part-body");
      paintingPreview = true;
      try { DRAW[id](inner); }
      finally { paintingPreview = false; }
      preview.appendChild(inner);
      var copy = el("div", "fav-copy");
      copy.appendChild(el("strong", null, view.name));
      copy.appendChild(el("p", null, viewAbout(view)));
      var remove = el("button", "fav-x", "Remove");
      remove.type = "button";
      remove.setAttribute("aria-label", "Unfavorite the " + view.name + " layout");
      remove.addEventListener("click", function () { toggleViewFav(id); });
      copy.appendChild(remove);
      item.appendChild(preview);
      item.appendChild(copy);
      group.appendChild(item);
    });
    tray.appendChild(group);
  }

  function paintTray() {
    var tray = api.tray;
    tray.textContent = "";
    var parts = likedParts();
    var views = likedViews();
    api.count.textContent = (views.length + parts.length) ? String(views.length + parts.length) : "";
    if (!views.length && !parts.length) {
      tray.appendChild(el("p", "fav-empty", "Heart a layout, or a header, a chart, a card, or a list. They collect here."));
      return;
    }
    paintViewFavs(tray);
    VIEWS.forEach(function (view) {
      var mine = favs.filter(function (key) { return key.indexOf(view.id + ":") === 0 && PARTS[key]; });
      if (!mine.length) return;
      var group = el("section", "fav-group");
      group.appendChild(el("h4", "fav-view", view.name));
      mine.forEach(function (key) {
        var meta = PARTS[key];
        var item = el("article", "fav-item");
        var preview = el("div", "fav-preview");
        preview.setAttribute("aria-hidden", "true");
        var inner = el("div", "part-body");
        partDraw(meta)(inner);
        preview.appendChild(inner);
        var copy = el("div", "fav-copy");
        copy.appendChild(el("strong", null, partLabel(meta)));
        copy.appendChild(el("p", null, partAbout(meta)));
        var remove = el("button", "fav-x", "Remove");
        remove.type = "button";
        remove.setAttribute("aria-label", "Unfavorite " + partLabel(meta));
        remove.addEventListener("click", function () { toggleFav(key); });
        copy.appendChild(remove);
        item.appendChild(preview);
        item.appendChild(copy);
        group.appendChild(item);
      });
      tray.appendChild(group);
    });
  }

  function brief() {
    var views = likedViews();
    var liked = likedParts();
    if (!views.length && !liked.length) return "No layouts or parts are hearted yet.";
    var lines = [
      "Build a page from these Style Lab layouts.",
      usingHabits()
        ? "The sample is a habit log from Sep 1 to Dec 11, 2026: streaks, completion, steps, sleep, weight, and workouts."
        : "The sample is one bench log: 3D-print jobs, filament spools, and spool orders.",
      "Use the current Style Lab colors, type, corners, and shadow.",
      ""
    ];
    if (views.length) {
      lines.push("Liked layouts");
      views.forEach(function (id) {
        var view = viewById(id);
        lines.push("- " + view.name + ": " + viewAbout(view));
      });
      lines.push("");
    }
    if (liked.length) {
      lines.push("Liked parts");
      VIEWS.forEach(function (view) {
        var mine = liked.filter(function (key) { return key.indexOf(view.id + ":") === 0; });
        if (!mine.length) return;
        lines.push(view.name);
        mine.forEach(function (key) {
          var meta = PARTS[key];
          lines.push("- " + partLabel(meta) + ": " + partAbout(meta));
        });
        lines.push("");
      });
    }
    return lines.join("\n").trim();
  }

  function copyFavs() {
    var text = brief();
    var empty = !likedViews().length && !likedParts().length;
    function done() {
      api.status.textContent = empty ? "Copied. Nothing is hearted yet." : "Copied. Paste it into a design chat.";
      global.clearTimeout(copyTimer);
      copyTimer = global.setTimeout(function () { api.status.textContent = ""; }, 2500);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text, done); });
      return;
    }
    fallbackCopy(text, done);
  }

  function fallbackCopy(text, done) {
    var area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.left = "-999px";
    document.body.appendChild(area);
    area.select();
    try { document.execCommand("copy"); } catch (e) { /* the brief is still described on screen */ }
    document.body.removeChild(area);
    done();
  }

function paintDataset() {
  if (!api || !api.dataHabits) return;
  var habits = usingHabits();
  api.dataHabits.classList.toggle("is-on", habits);
  api.dataBench.classList.toggle("is-on", !habits);
  api.dataHabits.setAttribute("aria-pressed", habits ? "true" : "false");
  api.dataBench.setAttribute("aria-pressed", habits ? "false" : "true");
}

function chooseDataset(id) {
  var next = id === "bench" ? "bench" : "habits";
  if (dataset === next) return;
  dataset = next;
  if (api.setDataset) api.setDataset(next);
  if (api.stage) api.stage.scrollTop = 0;
  paint();
}

function paint() {
  if (!api) return;
  if (api.getDataset) dataset = api.getDataset() === "bench" ? "bench" : "habits";
  var scroll = api.stage.scrollTop;
  applySkin();
  paintPicker();
  paintDataset();
  api.stage.textContent = "";
  api.stage.appendChild(viewHead());
  if (usingHabits() && (!global.HabitViews || !HabitViews.ready())) {
    var msg = global.HabitViews && HabitViews.failed()
      ? "The habit log didn’t load. Switch to the bench log."
      : "Loading the habit log…";
    api.stage.appendChild(el("p", "lay-deck", msg));
    if (global.HabitViews && !HabitViews.failed()) HabitViews.whenReady(paint);
  } else {
    DRAW[ui.view](api.stage);
  }
  paintTray();
  api.stage.scrollTop = scroll;
}

function mount(opts) {
  api = opts;
  favs = (opts.getFavs() || []).slice();
  viewFavs = (opts.getViewFavs() || []).slice();
  ui.view = VIEW_IDS[opts.getView()] ? opts.getView() : "scroll";
  dataset = opts.getDataset && opts.getDataset() === "bench" ? "bench" : "habits";
  if (opts.dataHabits) opts.dataHabits.addEventListener("click", function () { chooseDataset("habits"); });
  if (opts.dataBench) opts.dataBench.addEventListener("click", function () { chooseDataset("bench"); });
    opts.picker.textContent = "";
    opts.picker.setAttribute("role", "radiogroup");
    VIEWS.forEach(function (view) {
      var wrap = el("div", "layout-pick-wrap");
      wrap.dataset.view = view.id;
      var button = el("button", "layout-pick", view.chip);
      button.type = "button";
      button.setAttribute("role", "radio");
      button.setAttribute("title", view.name);
      button.addEventListener("click", function () {
        if (ui.view === view.id) return;
        ui.view = view.id;
        api.stage.scrollTop = 0;
        api.setView(view.id);
        paint();
      });
      var heart = el("button", "layout-heart");
      heart.type = "button";
      heart.innerHTML = heartMarkup(false);
      heart.addEventListener("click", function (event) {
        event.stopPropagation();
        toggleViewFav(view.id);
      });
      wrap.appendChild(button);
      wrap.appendChild(heart);
      opts.picker.appendChild(wrap);
    });
    opts.copyBtn.addEventListener("click", copyFavs);
  }

  function refresh() {
    paint();
  }

  function cleanFavs(list) {
    if (!Array.isArray(list)) return [];
    var seen = {};
    var out = [];
    list.forEach(function (id) {
      if (typeof id !== "string" || !/^[a-z][a-z0-9-]{0,20}:[a-z][a-z0-9-]{0,20}$/.test(id)) return;
      if (id.indexOf("split:") === 0) return;
      if (seen[id]) return;
      seen[id] = 1;
      out.push(id);
    });
    return out.slice(0, 80);
  }

  function cleanViewFavs(list) {
    if (!Array.isArray(list)) return [];
    var seen = {};
    var out = [];
    list.forEach(function (id) {
      if (!VIEW_IDS[id] || seen[id]) return;
      seen[id] = 1;
      out.push(id);
    });
    return out.slice(0, 10);
  }

  global.StyleLayouts = {
    mount: mount,
    refresh: refresh,
    cleanFavs: cleanFavs,
    cleanViewFavs: cleanViewFavs,
    defineHabit: defineHabit,
    views: VIEW_IDS,
    brief: brief
  };
})(window);
