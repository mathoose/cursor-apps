(function () {
  "use strict";

  var STORAGE_KEY = "local-events-v1";
  var EVENTS_URL = "events.json?v=17";
  var HOODS_URL = "../coffee-drinks-map/neighborhoods.json?v=15";
  var ICS = window.LocalEventsICS;
  var DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var TAG_LABEL = {
    free: "Free",
    art: "Art",
    music: "Music",
    dance: "Dance",
    film: "Film",
    market: "Market",
    nightlife: "Nightlife",
    health: "Health",
    family: "Family",
    outdoors: "Outdoors",
    rsvp: "RSVP",
    workshop: "Workshop",
    holiday: "Holiday"
  };
  // Walking circle only: East Passyunk / South Philly up to the stadiums edge,
  // the Delaware on the east, Fishtown / Northern Liberties / Temple on the north,
  // Fairmount and University City on the west. Shown even with no events that day.
  var PHILLY_AREAS = [
    { label: "Center City" },
    { label: "Old City" },
    { label: "Rittenhouse" },
    { label: "South Street" },
    { label: "Queen Village" },
    { label: "Bella Vista" },
    { label: "Passyunk", match: ["Passyunk"] },
    { label: "South Philly" },
    { label: "Fairmount" },
    { label: "Spring Garden" },
    { label: "Callowhill" },
    { label: "Northern Liberties" },
    { label: "Fishtown" },
    { label: "Temple" },
    { label: "University City" },
    { label: "Waterfront", match: ["Waterfront", "Penn's Landing", "Penn’s Landing"] }
  ];

  var days = [];
  var activeDate = null;
  var activeTag = "all";
  var activeArea = "all";
  var viewMode = "collapsed";
  var selectedHoods = [];
  var hoodCatalog = [];
  var hoodMap = null;
  var hoodLayers = {};
  var onEvents = false;
  var choseOnce = false;
  var openKeys = new Set();
  var eventMap = null;
  var pinLayer = null;
  var toastTimer = null;
  var prefs = loadPrefs();
  selectedHoods = prefs.hoods.slice();
  var checked = new Set(prefs.checked);
  var addedInSheet = new Set();

  var els = {
    dayChips: document.getElementById("dayChips"),
    dayKicker: document.getElementById("dayKicker"),
    dayTitle: document.getElementById("dayTitle"),
    dayLede: document.getElementById("dayLede"),
    headerSub: document.getElementById("headerSub"),
    q: document.getElementById("q"),
    chips: document.getElementById("chips"),
    areaChips: document.getElementById("areaChips"),
    count: document.getElementById("count"),
    list: document.getElementById("list"),
    addBtn: document.getElementById("addBtn"),
    hint: document.getElementById("hint"),
    toast: document.getElementById("toast"),
    sheet: document.getElementById("calSheet"),
    sheetAll: document.getElementById("calSheetAll"),
    sheetList: document.getElementById("calSheetList"),
    sheetIntro: document.getElementById("calSheetIntro"),
    sheetShare: document.getElementById("calSheetShare"),
    sheetClose: document.getElementById("calSheetClose"),
    updatedLine: document.getElementById("updatedLine"),
    notices: document.getElementById("notices"),
    dayIntro: document.getElementById("dayIntro"),
    viewList: document.getElementById("viewList"),
    viewCollapsed: document.getElementById("viewCollapsed"),
    viewMap: document.getElementById("viewMap"),
    eventMap: document.getElementById("eventMap"),
    pinDetail: document.getElementById("pinDetail"),
    mapFallback: document.getElementById("mapFallback"),
    hoodScreen: document.getElementById("hoodScreen"),
    hoodMap: document.getElementById("hoodMap"),
    hoodList: document.getElementById("hoodList"),
    hoodGo: document.getElementById("hoodGo"),
    hoodClear: document.getElementById("hoodClear"),
    hoodPicked: document.getElementById("hoodPicked"),
    eventsScreen: document.getElementById("eventsScreen"),
    dock: document.getElementById("bottomDock")
  };

  function loadPrefs() {
    try {
      var p = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      return {
        checked: Array.isArray(p.checked) ? p.checked : [],
        day: typeof p.day === "string" ? p.day : null,
        hoods: Array.isArray(p.hoods) ? p.hoods.filter(function (id) { return typeof id === "string"; }) : []
      };
    } catch (e) {
      return { checked: [], day: null, hoods: [] };
    }
  }

  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        checked: Array.from(checked),
        day: activeDate,
        hoods: selectedHoods.slice()
      }));
    } catch (e) { /* storage full or private mode */ }
  }

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.classList.remove("show"); }, 2600);
  }

  function isAppleMobile() {
    return /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }

  function todayKey() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function parseDateKey(key) {
    var p = String(key).split("-");
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }

  function longDate(key) {
    var d = parseDateKey(key);
    return DAY_NAMES[d.getDay()] + ", " + MONTHS[d.getMonth()] + " " + d.getDate();
  }

  function eventKey(day, ev) {
    return day.date + ":" + ev.id;
  }

  function currentDay() {
    for (var i = 0; i < days.length; i++) {
      if (days[i].date === activeDate) return days[i];
    }
    return days[0] || null;
  }

  function pickDefaultDay() {
    var today = todayKey();
    if (prefs.day && days.some(function (d) { return d.date === prefs.day && d.date >= today; })) return prefs.day;
    var upcoming = days.filter(function (d) { return d.date >= today; });
    if (upcoming.length) return upcoming[0].date;
    return days.length ? days[days.length - 1].date : null;
  }

  function mapsUrl(ev) {
    var params = new URLSearchParams({ q: ev.venue, address: ev.address });
    return "https://maps.apple.com/?" + params.toString();
  }

  function areasForDay(day) {
    if (!day) return [];
    if (day.city === "Philadelphia") return PHILLY_AREAS;
    var seen = {};
    var out = [];
    day.events.forEach(function (ev) {
      String(ev.neighborhood || "").split("·").forEach(function (part) {
        var label = part.trim();
        if (label && !seen[label]) {
          seen[label] = true;
          out.push({ label: label });
        }
      });
    });
    return out;
  }

  function inArea(ev, area) {
    var hay = String(ev.neighborhood || "").toLowerCase();
    return (area.match || [area.label]).some(function (m) {
      var needle = m.toLowerCase();
      var at = hay.indexOf(needle);
      while (at >= 0) {
        if (at === 0 || !/[a-z]/.test(hay.charAt(at - 1))) return true;
        at = hay.indexOf(needle, at + 1);
      }
      return false;
    });
  }

  function findArea(day, label) {
    var list = areasForDay(day);
    for (var i = 0; i < list.length; i++) if (list[i].label === label) return list[i];
    return null;
  }

  function pointInRing(lat, lng, ring) {
    var inside = false;
    for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      var yi = ring[i][0], xi = ring[i][1];
      var yj = ring[j][0], xj = ring[j][1];
      var cross = ((yi > lat) !== (yj > lat)) && (lng < (xj - xi) * (lat - yi) / ((yj - yi) || 1e-12) + xi);
      if (cross) inside = !inside;
    }
    return inside;
  }

  function eventHoodIds(ev) {
    var hits = [];
    if (typeof ev.lat === "number" && typeof ev.lng === "number") {
      hoodCatalog.forEach(function (hood) {
        if (hood.ring && pointInRing(ev.lat, ev.lng, hood.ring)) hits.push(hood.id);
      });
    }
    if (hits.length) return hits;
    var hay = String(ev.neighborhood || "").toLowerCase();
    hoodCatalog.forEach(function (hood) {
      if (hood.ring) {
        if (hay.indexOf(hood.name.toLowerCase()) >= 0) hits.push(hood.id);
        else if (hood.also && hay.indexOf(String(hood.also).toLowerCase()) >= 0) hits.push(hood.id);
      } else if (placeName(ev) === hood.name) hits.push(hood.id);
    });
    return hits;
  }

  function visibleEvents() {
    var day = currentDay();
    if (!day) return [];
    var q = els.q.value.trim().toLowerCase();
    var area = activeArea === "all" ? null : findArea(day, activeArea);
    return day.events.filter(function (ev) {
      if (activeTag !== "all" && ev.tags.indexOf(activeTag) < 0) return false;
      if (selectedHoods.length && !eventHoodIds(ev).some(function (id) { return selectedHoods.indexOf(id) >= 0; })) return false;
      if (area && !inArea(ev, area)) return false;
      if (!q) return true;
      var hay = [
        ev.title, ev.venue, ev.address, ev.neighborhood, ev.price,
        ev.priceNote, ev.hours, ev.blurb, ev.tags.join(" ")
      ].join(" ").toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function link(href, label) {
    var a = el("a", null, label);
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener";
    return a;
  }

  function absoluteIcs(path) {
    return new URL(path, window.location.href).href;
  }

  /** An https .ics link imports events. webcal would subscribe a calendar instead. */
  function calendarHref(path) {
    return absoluteIcs(path);
  }

  function calendarLink(path, label, className) {
    var a = el("a", className, label);
    a.href = calendarHref(path);
    a.type = "text/calendar";
    return a;
  }

  function fact(label, value) {
    var p = el("p", "fact");
    p.appendChild(el("strong", null, label));
    p.appendChild(document.createTextNode(" " + value));
    return p;
  }

  function renderDayChips() {
    els.dayChips.innerHTML = "";
    els.dayChips.hidden = days.length < 2;
    if (days.length < 2) return;
    var today = todayKey();
    days.forEach(function (day) {
      var d = parseDateKey(day.date);
      var btn = el("button", "day-chip" + (day.date < today ? " past" : ""));
      btn.type = "button";
      btn.setAttribute("aria-pressed", String(day.date === activeDate));
      btn.appendChild(document.createTextNode(DAY_NAMES[d.getDay()].slice(0, 3) + " " + MONTHS[d.getMonth()].slice(0, 3) + " " + d.getDate()));
      var sub = day.date === today ? "Today" : day.events.length + " events";
      btn.appendChild(el("small", null, sub));
      btn.addEventListener("click", function () {
        activeDate = day.date;
        activeTag = "all";
        activeArea = "all";
        savePrefs();
        renderAll();
      });
      els.dayChips.appendChild(btn);
    });
  }

  function renderIntro() {
    var day = currentDay();
    if (!day) {
      els.dayTitle.textContent = "No events yet";
      els.dayLede.textContent = "";
      return;
    }
    els.dayKicker.textContent = (day.city || "Local") + (day.title ? " · " + day.title : "");
    els.dayTitle.textContent = longDate(day.date);
    els.headerSub.textContent = (day.city || "Local") + " · " + day.events.length + " events";
    els.dayLede.innerHTML = "";
    if (day.source && day.source.url) {
      els.dayLede.appendChild(document.createTextNode("From the "));
      els.dayLede.appendChild(link(day.source.url, day.source.label || "source"));
      els.dayLede.appendChild(document.createTextNode(". "));
    }
    if (day.note) els.dayLede.appendChild(document.createTextNode(day.note));
    if (day.date < todayKey()) {
      els.dayLede.appendChild(document.createElement("br"));
      els.dayLede.appendChild(el("span", "past-note", "This day has passed"));
    }
  }

  function renderChips() {
    var day = currentDay();
    var used = new Set();
    if (day) day.events.forEach(function (ev) { ev.tags.forEach(function (t) { used.add(t); }); });
    var tags = ["all"].concat(Object.keys(TAG_LABEL).filter(function (t) { return used.has(t); }));
    if (tags.indexOf(activeTag) < 0) activeTag = "all";
    els.chips.innerHTML = "";
    tags.forEach(function (tag) {
      var btn = el("button", "chip", tag === "all" ? "All" : TAG_LABEL[tag]);
      btn.type = "button";
      btn.setAttribute("aria-pressed", String(tag === activeTag));
      btn.addEventListener("click", function () {
        activeTag = tag;
        renderChips();
        renderList();
      });
      els.chips.appendChild(btn);
    });
  }

  function renderAreaChips() {
    if (els.areaChips) els.areaChips.hidden = true;
  }

  function bindCheck(box, key, card) {
    box.addEventListener("change", function () {
      if (box.checked) checked.add(key);
      else checked.delete(key);
      savePrefs();
      card.classList.toggle("checked", box.checked);
      updateCount();
      updateDock();
    });
  }

  function eventLinks(ev) {
    var links = el("div", "links");
    links.appendChild(link(mapsUrl(ev), "Apple Maps"));
    if (ev.website) links.appendChild(link(ev.website, ev.websiteLabel || "Website"));
    var sourceUrl = ev.source && typeof ev.source === "object" ? ev.source.url : ev.source;
    var sourceLabel = ev.source && typeof ev.source === "object" && ev.source.label ? ev.source.label : "Source";
    if (sourceUrl && sourceUrl !== ev.website) links.appendChild(link(sourceUrl, sourceLabel));
    if (ev.extraUrl) links.appendChild(link(ev.extraUrl, ev.extraLabel || "More"));
    if (ev.ticketsUrl) links.appendChild(link(ev.ticketsUrl, ev.ticketsLabel || "Tickets"));
    else if (ev.ticketsLabel) links.appendChild(el("span", null, ev.ticketsLabel));
    return links;
  }

  function eventTags(ev) {
    var meta = el("div", "meta");
    ev.tags.forEach(function (tag) {
      meta.appendChild(el("span", "pill" + (tag === "free" ? " free" : ""), TAG_LABEL[tag] || tag));
    });
    return meta;
  }

  function eventHeading(day, ev, card) {
    var key = eventKey(day, ev);
    var top = el("div", "card-top");
    var box = document.createElement("input");
    box.type = "checkbox";
    box.checked = checked.has(key);
    box.id = "ev-" + day.date + "-" + ev.id;
    box.setAttribute("aria-label", "Select " + ev.title);
    bindCheck(box, key, card);
    var titles = el("div", "card-titles");
    var h3 = el("h3");
    var lab = el("label", null, ev.title);
    lab.htmlFor = box.id;
    h3.appendChild(lab);
    titles.appendChild(h3);
    titles.appendChild(el("p", "where", ev.neighborhood));
    top.appendChild(box);
    top.appendChild(titles);
    return top;
  }

  function renderCard(day, ev) {
    var key = eventKey(day, ev);
    var card = el("article", "card" + (checked.has(key) ? " checked" : ""));
    var place = el("p", "fact");
    place.appendChild(el("strong", null, ev.venue));
    card.appendChild(eventHeading(day, ev, card));
    card.appendChild(eventTags(ev));
    card.appendChild(fact("Hours", ev.hours));
    card.appendChild(fact("Price", ev.price));
    card.appendChild(place);
    card.appendChild(eventLinks(ev));
    if (ev.priceNote) card.appendChild(el("p", "note", ev.priceNote));
    card.appendChild(calendarLink(ICS.eventPath(day, ev), "Add to Apple Calendar", "solo"));
    return card;
  }

  function renderCollapsed(day, ev) {
    var key = eventKey(day, ev);
    var open = openKeys.has(key);
    var card = el("article", "card row" + (checked.has(key) ? " checked" : "") + (open ? " open" : ""));
    var top = eventHeading(day, ev, card);
    var toggle = el("button", "row-toggle", open ? "Hide" : "Details");
    toggle.type = "button";
    toggle.setAttribute("aria-expanded", String(open));
    var moreId = "more-" + day.date + "-" + ev.id;
    toggle.setAttribute("aria-controls", moreId);
    var more = el("div", "card-more");
    more.id = moreId;
    more.hidden = !open;
    var place = el("p", "fact");
    place.appendChild(el("strong", null, ev.venue));
    more.appendChild(eventTags(ev));
    more.appendChild(place);
    more.appendChild(eventLinks(ev));
    if (ev.priceNote) more.appendChild(el("p", "note", ev.priceNote));
    more.appendChild(calendarLink(ICS.eventPath(day, ev), "Add to Apple Calendar", "solo"));
    toggle.addEventListener("click", function () {
      var now = more.hidden;
      more.hidden = !now;
      card.classList.toggle("open", now);
      toggle.setAttribute("aria-expanded", String(now));
      toggle.textContent = now ? "Hide" : "Details";
      if (now) openKeys.add(key);
      else openKeys.delete(key);
    });
    top.appendChild(toggle);
    card.appendChild(top);
    card.appendChild(el("p", "row-line", ev.hours + " · " + ev.price));
    card.appendChild(more);
    return card;
  }

  function renderList() {
    var day = currentDay();
    var shown = visibleEvents();
    els.list.classList.toggle("collapsed", viewMode === "collapsed");
    els.list.innerHTML = "";
    if (!shown.length) {
      var msg = "No events loaded.";
      if (day && selectedHoods.length && !els.q.value.trim() && activeTag === "all") {
        msg = "Nothing in " + selectedHoodLabel() + " on " + longDate(day.date) + ".";
      } else if (day && activeArea !== "all" && !els.q.value.trim() && activeTag === "all") {
        msg = "Nothing in " + activeArea + " on " + longDate(day.date) + ".";
      } else if (day) {
        msg = "Nothing matches those filters.";
      }
      els.list.appendChild(el("p", "empty", msg));
    }
    shown.forEach(function (ev) {
      els.list.appendChild(viewMode === "collapsed" ? renderCollapsed(day, ev) : renderCard(day, ev));
    });
    updateCount();
    updateDock();
    renderMap();
  }

  function updateCount() {
    var day = currentDay();
    var onDay = day ? day.events.filter(function (ev) { return checked.has(eventKey(day, ev)); }).length : 0;
    els.count.textContent = visibleEvents().length + " shown · " + onDay + " checked";
  }

  function checkedItems() {
    var items = [];
    days.forEach(function (day) {
      day.events.forEach(function (ev) {
        if (checked.has(eventKey(day, ev))) items.push({ day: day, ev: ev });
      });
    });
    return items;
  }

  function calendarTarget() {
    var items = checkedItems();
    var day = currentDay();
    if (!items.length) {
      if (!day || !day.events.length) return null;
      return { path: ICS.dayPath(day), direct: true };
    }
    if (items.length === 1) {
      return { path: ICS.eventPath(items[0].day, items[0].ev), direct: true };
    }
    var byDate = {};
    items.forEach(function (item) { byDate[item.day.date] = item.day; });
    var dates = Object.keys(byDate);
    var complete = dates.every(function (date) {
      var d = byDate[date];
      return d.events.length > 0 && d.events.every(function (ev) { return checked.has(eventKey(d, ev)); });
    });
    if (complete && dates.length === 1) return { path: ICS.dayPath(byDate[dates[0]]), direct: true };
    return { direct: false };
  }

  function updateDock() {
    var n = checkedItems().length;
    var day = currentDay();
    var target = calendarTarget();
    els.addBtn.setAttribute("aria-disabled", target ? "false" : "true");
    if (target && target.direct) els.addBtn.href = calendarHref(target.path);
    else els.addBtn.href = "#";
    if (!day || !day.events.length) {
      els.addBtn.textContent = "Add to Apple Calendar";
      els.hint.textContent = "No events on this day.";
      return;
    }
    if (n === 0) {
      els.addBtn.textContent = "Add this day to Apple Calendar";
      els.hint.textContent = "Adds each event on this day. You can put them on the calendar you share.";
    } else if (n === 1) {
      els.addBtn.textContent = "Add 1 event to Apple Calendar";
      els.hint.textContent = "Adds one event, so you can put it on the calendar you share.";
    } else if (target && target.direct) {
      els.addBtn.textContent = "Add " + n + " events to Apple Calendar";
      els.hint.textContent = "Adds each of these as its own event, so you can put them on the calendar you share.";
    } else {
      els.addBtn.textContent = "Add " + n + " events to Apple Calendar";
      els.hint.textContent = "Each Add saves that event. Come back for the next one.";
    }
  }

  function renderAll() {
    renderDayChips();
    renderIntro();
    renderChips();
    renderAreaChips();
    renderList();
  }

  function fullDaysIn() {
    return days.filter(function (day) {
      return day.events.length > 1 && day.events.every(function (ev) { return checked.has(eventKey(day, ev)); });
    });
  }

  function openSheet() {
    var items = checkedItems();
    if (!items.length) return;
    addedInSheet = new Set();

    els.sheetAll.innerHTML = "";
    fullDaysIn().forEach(function (day) {
      var a = calendarLink(ICS.dayPath(day), "Add all " + day.events.length + " from " + longDate(day.date), "btn btn-primary cal-all");
      els.sheetAll.appendChild(a);
    });

    els.sheetIntro.textContent = items.length === 1
      ? "Tap Add. This saves one calendar event, not a subscription."
      : "Tap Add on each one. Each save is a calendar event, then come back for the next.";

    els.sheetList.innerHTML = "";
    items.forEach(function (item) {
      var key = eventKey(item.day, item.ev);
      var row = el("li", "cal-row");
      var text = el("div", "cal-row-text");
      text.appendChild(el("strong", null, item.ev.title));
      text.appendChild(el("span", null, (days.length > 1 ? longDate(item.day.date) + " · " : "") + item.ev.hours));
      var a = calendarLink(ICS.eventPath(item.day, item.ev), "Add", "cal-add");
      a.addEventListener("click", function () {
        addedInSheet.add(key);
        row.classList.add("added");
        a.textContent = "Added";
      });
      row.appendChild(text);
      row.appendChild(a);
      els.sheetList.appendChild(row);
    });

    els.sheet.hidden = false;
    document.body.classList.add("sheet-open");
  }

  function closeSheet() {
    els.sheet.hidden = true;
    document.body.classList.remove("sheet-open");
  }

  function shareCombined() {
    var items = checkedItems();
    if (!items.length) return;
    var ics = ICS.build(items);
    var dates = Array.from(new Set(items.map(function (i) { return i.day.date; })));
    var filename = dates.length === 1 ? "local-events-" + dates[0] + ".ics" : "local-events.ics";
    var file = null;
    try {
      file = new File([ics], filename, { type: "text/calendar" });
    } catch (e) { /* older Safari without File constructor */ }
    if (isAppleMobile() && file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: ICS.calendarName(items) }).catch(function () {});
      return;
    }
    var url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2500);
    showToast("Saved " + filename);
  }

  document.getElementById("selectShown").addEventListener("click", function () {
    var day = currentDay();
    if (!day) return;
    visibleEvents().forEach(function (ev) { checked.add(eventKey(day, ev)); });
    savePrefs();
    renderList();
  });

  document.getElementById("clearBtn").addEventListener("click", function () {
    var day = currentDay();
    if (!day) return;
    day.events.forEach(function (ev) { checked.delete(eventKey(day, ev)); });
    savePrefs();
    renderList();
  });

  els.addBtn.addEventListener("click", function (e) {
    var target = calendarTarget();
    if (!target || !target.direct) {
      e.preventDefault();
      if (target) openSheet();
    }
  });

  function setView(mode) {
    if (mode !== "collapsed" && mode !== "map") mode = "list";
    viewMode = mode;
    els.viewList.setAttribute("aria-pressed", String(viewMode === "list"));
    els.viewCollapsed.setAttribute("aria-pressed", String(viewMode === "collapsed"));
    els.viewMap.setAttribute("aria-pressed", String(viewMode === "map"));
    els.eventMap.hidden = viewMode !== "map";
    els.list.hidden = viewMode === "map";
    if (els.dayIntro) els.dayIntro.hidden = viewMode === "map";
    if (viewMode !== "map") clearPinDetail();
    if (viewMode === "map") {
      renderMap();
      requestAnimationFrame(function () {
        els.eventMap.scrollIntoView({ block: "start", behavior: "smooth" });
      });
    } else {
      renderList();
      if (viewMode === "collapsed") {
        requestAnimationFrame(function () {
          els.list.scrollIntoView({ block: "start", behavior: "smooth" });
        });
      }
    }
  }

  els.viewList.addEventListener("click", function () { setView("list"); });
  els.viewCollapsed.addEventListener("click", function () { setView("collapsed"); });
  els.viewMap.addEventListener("click", function () { setView("map"); });

  function groupPins(events) {
    var groups = [];
    events.forEach(function (ev) {
      if (typeof ev.lat !== "number" || typeof ev.lng !== "number") return;
      if (window.PhillyWalkMap && !PhillyWalkMap.contains(ev.lat, ev.lng)) return;
      var found = null;
      for (var i = 0; i < groups.length; i++) {
        var meters = PhillyWalkMap.haversineMeters(groups[i].lat, groups[i].lng, ev.lat, ev.lng);
        if (meters < 350) { found = groups[i]; break; }
      }
      if (!found) {
        found = { lat: ev.lat, lng: ev.lng, events: [] };
        groups.push(found);
      }
      found.events.push(ev);
    });
    return groups;
  }

  function placeName(ev) {
    var parts = String(ev.neighborhood || "").split("·").map(function (part) {
      return part.trim();
    }).filter(Boolean);
    return parts.length ? parts[parts.length - 1] : "Here";
  }

  function shortTitle(title) {
    var words = String(title || "").split(/\s+/).filter(Boolean);
    if (!words.length) return "Event";
    if (words[0].length >= 8 || words.length === 1) return words[0];
    return words[0] + " " + words[1];
  }

  function pinLabel(group) {
    if (group.events.length === 1) return shortTitle(group.events[0].title);
    return placeName(group.events[0]) + " · " + group.events.length;
  }

  function labelDirection(lat, lng) {
    var y = lat - 39.9526;
    var x = (lng + 75.165) * Math.cos(39.95 * Math.PI / 180);
    if (Math.abs(y) > Math.abs(x)) return y > 0 ? "top" : "bottom";
    return x > 0 ? "right" : "left";
  }

  function pinPopup(day, events) {
    var wrap = el("div", "pin-pop");
    events.forEach(function (ev) {
      var block = el("div", "pin-pop-ev");
      block.appendChild(el("strong", null, ev.title));
      block.appendChild(el("p", null, ev.hours + " · " + ev.price));
      block.appendChild(el("p", null, ev.venue));
      var more = el("div", "card-more");
      more.hidden = true;
      more.appendChild(eventTags(ev));
      more.appendChild(eventLinks(ev));
      if (ev.priceNote) more.appendChild(el("p", "note", ev.priceNote));
      more.appendChild(calendarLink(ICS.eventPath(day, ev), "Add to Apple Calendar", "solo"));
      var toggle = el("button", "row-toggle", "Details");
      toggle.type = "button";
      toggle.setAttribute("aria-expanded", "false");
      toggle.addEventListener("click", function () {
        var open = more.hidden;
        more.hidden = !open;
        toggle.setAttribute("aria-expanded", String(open));
        toggle.textContent = open ? "Hide" : "Details";
      });
      block.appendChild(toggle);
      block.appendChild(more);
      wrap.appendChild(block);
    });
    return wrap;
  }

  function clearPinDetail() {
    if (!els.pinDetail) return;
    els.pinDetail.innerHTML = "";
    els.pinDetail.hidden = true;
  }

  function showPinDetail(day, events) {
    if (!els.pinDetail) return;
    els.pinDetail.innerHTML = "";
    els.pinDetail.appendChild(pinPopup(day, events));
    els.pinDetail.hidden = false;
    requestAnimationFrame(function () {
      els.pinDetail.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
  }

  function ensureMap() {
    if (eventMap || typeof L === "undefined" || !window.PhillyWalkMap) return;
    eventMap = L.map(els.eventMap, { zoomControl: true, attributionControl: true });
    PhillyWalkMap.addTiles(eventMap);
    PhillyWalkMap.applyLimits(eventMap);
    eventMap.setMinZoom(12);
    eventMap.setMaxBounds([
      [39.878 - 0.04, -75.222 - 0.04],
      [39.992 + 0.04, -75.114 + 0.04]
    ]);
    eventMap.options.maxBoundsViscosity = 0.25;
    PhillyWalkMap.ensurePinPane(eventMap);
    PhillyWalkMap.bindZoomLabels(eventMap);
    PhillyWalkMap.fit(eventMap);
    pinLayer = L.layerGroup().addTo(eventMap);
  }

  function renderMap() {
    if (viewMode !== "map") return;
    if (typeof L === "undefined" || !window.PhillyWalkMap) {
      els.eventMap.hidden = true;
      if (els.mapFallback) els.mapFallback.hidden = false;
      return;
    }
    if (els.mapFallback) els.mapFallback.hidden = true;
    els.eventMap.hidden = false;
    ensureMap();
    if (!eventMap || !pinLayer) return;
    clearPinDetail();
    pinLayer.clearLayers();
    var day = currentDay();
    var groups = groupPins(visibleEvents());
    var bounds = [];
    var selectedMarker = null;
    groups.forEach(function (group) {
      var marker = PhillyWalkMap.addCirclePin([group.lat, group.lng], {
        fillColor: "#9a3412",
        label: pinLabel(group),
        labelClass: "event-pin-name",
        labelInteractive: true,
        radius: 18,
        weight: 3,
        onClick: function () {
          if (selectedMarker && selectedMarker !== marker) {
            selectedMarker.setStyle({ radius: 18, fillColor: "#9a3412" });
          }
          marker.setStyle({ radius: 22, fillColor: "#7c2d12" });
          selectedMarker = marker;
          showPinDetail(day, group.events);
        }
      });
      if (!marker) return;
      var dir = labelDirection(group.lat, group.lng);
      var nudge = { top: [0, -16], bottom: [0, 16], left: [-16, 0], right: [16, 0] }[dir];
      marker.unbindTooltip();
      marker.bindTooltip(pinLabel(group), {
        permanent: true,
        direction: dir,
        offset: nudge,
        className: "philly-pin-label event-pin-name",
        opacity: 1,
        interactive: true
      });
      marker.addTo(pinLayer);
      bounds.push([group.lat, group.lng]);
    });
    requestAnimationFrame(function () {
      if (!eventMap) return;
      eventMap.invalidateSize();
      if (bounds.length === 1) eventMap.setView(bounds[0], 14);
      else if (bounds.length) {
        var lats = bounds.map(function (b) { return b[0]; });
        var lngs = bounds.map(function (b) { return b[1]; });
        var span = PhillyWalkMap.haversineMeters(
          Math.min.apply(null, lats), Math.min.apply(null, lngs),
          Math.max.apply(null, lats), Math.max.apply(null, lngs)
        );
        eventMap.fitBounds(bounds, {
          paddingTopLeft: [64, 72],
          paddingBottomRight: [64, 68],
          maxZoom: span < 2200 ? 15 : 12
        });
      } else PhillyWalkMap.fit(eventMap);
      requestAnimationFrame(function () { keepLabelsInView(); });
    });
  }

  function keepLabelsInView() {
    if (!eventMap || !els.eventMap) return;
    var box = els.eventMap.getBoundingClientRect();
    if (box.height < 40) return;
    var clipped = false;
    var nodes = els.eventMap.querySelectorAll(".leaflet-tooltip, path.leaflet-interactive");
    for (var i = 0; i < nodes.length; i++) {
      var r = nodes[i].getBoundingClientRect();
      if (r.width < 2) continue;
      if (r.top < box.top + 2 || r.bottom > box.bottom - 2 || r.left < box.left + 2 || r.right > box.right - 2) {
        clipped = true;
        break;
      }
    }
    if (clipped && eventMap.getZoom() > eventMap.getMinZoom()) {
      eventMap.zoomOut(1, { animate: false });
    }
  }
  els.sheetClose.addEventListener("click", closeSheet);
  els.sheetShare.addEventListener("click", shareCombined);
  els.sheet.addEventListener("click", function (e) {
    if (e.target === els.sheet) closeSheet();
  });

  els.q.addEventListener("input", function () {
    renderList();
  });

  function prettyUpdated(value) {
    var key = String(value || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return String(value || "");
    var d = parseDateKey(key);
    return MONTHS[d.getMonth()].slice(0, 3) + " " + d.getDate() + ", " + d.getFullYear();
  }

  function renderCatalogMeta(data) {
    if (els.updatedLine) {
      els.updatedLine.textContent = data && data.updated ? "Updated " + prettyUpdated(data.updated) : "";
    }
    if (!els.notices) return;
    els.notices.innerHTML = "";
    (data && data.notices || []).forEach(function (note) {
      if (!note || (!note.text && !note.title)) return;
      var p = el("p", "notice");
      if (note.title) {
        var strong = el("strong", null, note.title);
        p.appendChild(strong);
        p.appendChild(document.createTextNode(note.text ? ". " : ""));
      }
      if (note.text) p.appendChild(document.createTextNode(note.text + (note.url ? " " : "")));
      if (note.url) p.appendChild(link(note.url, note.linkLabel || "Source"));
      els.notices.appendChild(p);
    });
  }

  function selectedHoodLabel() {
    var names = hoodCatalog.filter(function (hood) {
      return selectedHoods.indexOf(hood.id) >= 0;
    }).map(function (hood) { return hood.name; });
    if (!names.length) return "these neighborhoods";
    if (names.length === 1) return names[0];
    if (names.length === 2) return names[0] + " and " + names[1];
    return names.length + " neighborhoods";
  }

  function hoodCount(hood) {
    var day = currentDay();
    if (!day) return 0;
    var n = 0;
    day.events.forEach(function (ev) {
      if (eventHoodIds(ev).indexOf(hood.id) >= 0) n += 1;
    });
    return n;
  }

  function hoodStyle(on) {
    return {
      color: on ? "#c2410c" : "#57534e",
      weight: on ? 2.5 : 1,
      fillColor: on ? "#fdba74" : "#e7e5e4",
      fillOpacity: on ? 0.62 : 0.28
    };
  }

  function updateHoodGo() {
    if (els.hoodGo) els.hoodGo.textContent = selectedHoods.length ? "See events" : "See all events";
    if (els.hoodClear) els.hoodClear.disabled = !selectedHoods.length;
    if (els.hoodPicked) {
      els.hoodPicked.textContent = selectedHoods.length
        ? selectedHoods.length + (selectedHoods.length === 1 ? " neighborhood picked" : " neighborhoods picked")
        : "";
    }
  }

  function paintHoods() {
    if (!els.hoodList) return;
    Array.prototype.forEach.call(els.hoodList.querySelectorAll("[data-hood]"), function (btn) {
      btn.classList.toggle("on", selectedHoods.indexOf(btn.getAttribute("data-hood")) >= 0);
    });
    Object.keys(hoodLayers).forEach(function (id) {
      hoodLayers[id].setStyle(hoodStyle(selectedHoods.indexOf(id) >= 0));
    });
    updateHoodGo();
  }

  function toggleHood(id) {
    var at = selectedHoods.indexOf(id);
    if (at >= 0) selectedHoods.splice(at, 1);
    else selectedHoods.push(id);
    savePrefs();
    paintHoods();
  }

  function renderHoodList() {
    if (!els.hoodList) return;
    els.hoodList.innerHTML = "";
    hoodCatalog.forEach(function (hood) {
      var btn = el("button", "");
      btn.type = "button";
      btn.setAttribute("data-hood", hood.id);
      var main = el("span", "hood-main");
      main.appendChild(el("span", "hood-name", hood.name));
      if (hood.also) main.appendChild(el("span", "hood-alias", hood.also));
      btn.appendChild(main);
      var n = hoodCount(hood);
      btn.appendChild(el("span", "hood-count", String(n)));
      if (!n) btn.classList.add("empty");
      els.hoodList.appendChild(btn);
    });
    paintHoods();
  }

  function fitHoodMap() {
    if (!hoodMap) return;
    var bounds = [];
    hoodCatalog.forEach(function (hood) {
      if (!hood.ring) return;
      hood.ring.forEach(function (pt) { bounds.push(pt); });
    });
    hoodMap.invalidateSize();
    if (bounds.length) hoodMap.fitBounds(bounds, { padding: [12, 12] });
  }

  function ensureHoodMap() {
    if (hoodMap || typeof L === "undefined" || !els.hoodMap) return;
    var drawable = hoodCatalog.some(function (hood) { return hood.ring; });
    if (!drawable) return;
    hoodMap = L.map(els.hoodMap, { zoomControl: true, attributionControl: false });
    if (window.PhillyWalkMap) PhillyWalkMap.addTiles(hoodMap);
    hoodCatalog.forEach(function (hood) {
      if (!hood.ring) return;
      var layer = L.polygon(hood.ring, hoodStyle(selectedHoods.indexOf(hood.id) >= 0));
      layer.on("click", function () { toggleHood(hood.id); });
      layer.addTo(hoodMap);
      hoodLayers[hood.id] = layer;
    });
    fitHoodMap();
  }

  function addExtraHoods() {
    var seen = {};
    days.forEach(function (day) {
      day.events.forEach(function (ev) {
        if (eventHoodIds(ev).length) return;
        var name = placeName(ev);
        if (name && name !== "Here") seen[name] = true;
      });
    });
    Object.keys(seen).sort().forEach(function (name) {
      hoodCatalog.push({ id: "extra:" + name, name: name, ring: null });
    });
  }

  function showHoodScreen() {
    onEvents = false;
    document.body.classList.add("picking");
    if (els.hoodScreen) els.hoodScreen.hidden = false;
    if (els.eventsScreen) els.eventsScreen.hidden = true;
    if (els.dock) els.dock.hidden = true;
    els.headerSub.textContent = "Pick a neighborhood";
    renderHoodList();
    ensureHoodMap();
    requestAnimationFrame(fitHoodMap);
  }

  function openEvents() {
    onEvents = true;
    if (!choseOnce) {
      viewMode = "collapsed";
      choseOnce = true;
    }
    document.body.classList.remove("picking");
    if (els.hoodScreen) els.hoodScreen.hidden = true;
    if (els.eventsScreen) els.eventsScreen.hidden = false;
    if (els.dock) els.dock.hidden = false;
    renderAll();
    setView(viewMode);
  }

  if (els.hoodList) {
    els.hoodList.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-hood]");
      if (btn) toggleHood(btn.getAttribute("data-hood"));
    });
  }
  if (els.hoodGo) els.hoodGo.addEventListener("click", openEvents);
  if (els.hoodClear) els.hoodClear.addEventListener("click", function () {
    selectedHoods = [];
    savePrefs();
    paintHoods();
  });
  var hoodBack = document.getElementById("hoodBack");
  if (hoodBack) hoodBack.addEventListener("click", showHoodScreen);

  Promise.all([
    fetch(EVENTS_URL).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }),
    fetch(HOODS_URL).then(function (r) {
      return r.ok ? r.json() : { neighborhoods: [] };
    }).catch(function () { return { neighborhoods: [] }; })
  ])
    .then(function (pair) {
      var data = pair[0];
      var doc = pair[1] || {};
      hoodCatalog = Array.isArray(doc.neighborhoods) ? doc.neighborhoods.slice() : [];
      renderCatalogMeta(data);
      days = (data && Array.isArray(data.days) ? data.days : [])
        .filter(function (d) { return d && d.date && Array.isArray(d.events); })
        .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
      var known = new Set();
      days.forEach(function (day) {
        day.events.forEach(function (ev) {
          ev.tags = Array.isArray(ev.tags) ? ev.tags : [];
          known.add(eventKey(day, ev));
        });
      });
      checked.forEach(function (k) { if (!known.has(k)) checked.delete(k); });
      activeDate = pickDefaultDay();
      addExtraHoods();
      var knownHoods = {};
      hoodCatalog.forEach(function (hood) { knownHoods[hood.id] = true; });
      selectedHoods = selectedHoods.filter(function (id) { return knownHoods[id]; });
      showHoodScreen();
    })
    .catch(function () {
      els.dayTitle.textContent = "Couldn’t load events";
      els.dayLede.textContent = "Check your connection and reopen the app.";
      els.list.innerHTML = "";
    });
})();
