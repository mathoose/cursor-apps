(function () {
  "use strict";

  var STORAGE_KEY = "city-axes-v1";
  var BLOCK_M = 137;
  var WALK_M_PER_MIN = 80;
  var MI = 1609.344;

  // Broad & Market, fitted to OpenStreetMap centerlines.
  // Market runs about 9.2° south of east. Broad is perpendicular, about 9.3° east of north.
  var ORIGIN = { lat: 39.952374, lng: -75.163512 };
  var X_HAT = { e: 0.9870662022149217, n: -0.16031316990506841 };
  var Y_HAT = { e: 0.16107802812148986, n: 0.9869416744957589 };
  var M_PER_DEG_LAT = 111320;
  var M_PER_DEG_LNG = 111320 * Math.cos(ORIGIN.lat * Math.PI / 180);

  var LANDMARKS = [
    { id: "city-hall", name: "City Hall", neighborhood: "Center City", lat: 39.952374, lng: -75.163512 },
    { id: "reading-terminal", name: "Reading Terminal Market", neighborhood: "Market East", lat: 39.95334, lng: -75.15955 },
    { id: "30th-st", name: "30th Street Station", neighborhood: "University City", lat: 39.95564, lng: -75.18198 },
    { id: "art-museum", name: "Art Museum", neighborhood: "Fairmount", lat: 39.96563, lng: -75.181 },
    { id: "logan-circle", name: "Logan Circle", neighborhood: "Parkway", lat: 39.9578, lng: -75.1708 },
    { id: "rittenhouse", name: "Rittenhouse Square", neighborhood: "Rittenhouse", lat: 39.94957, lng: -75.17185 },
    { id: "independence", name: "Independence Hall", neighborhood: "Old City", lat: 39.94889, lng: -75.15004 },
    { id: "washington-sq", name: "Washington Square", neighborhood: "Washington Square", lat: 39.947, lng: -75.1524 },
    { id: "penns-landing", name: "Penn's Landing", neighborhood: "Delaware waterfront", lat: 39.9456, lng: -75.1412 },
    { id: "broad-south", name: "Broad & South", neighborhood: "South Street", lat: 39.94295, lng: -75.16545 },
    { id: "italian-market", name: "Italian Market", neighborhood: "Bella Vista", lat: 39.9377, lng: -75.1584 },
    { id: "queen-village", name: "Queen Village", neighborhood: "Queen Village", lat: 39.9368, lng: -75.1485 },
    { id: "pennsport", name: "Pennsport", neighborhood: "Pennsport", lat: 39.9258, lng: -75.149 },
    { id: "grad-hospital", name: "Graduate Hospital", neighborhood: "Graduate Hospital", lat: 39.9436, lng: -75.1735 },
    { id: "stadiums", name: "Stadiums", neighborhood: "South Philadelphia", lat: 39.9012, lng: -75.172 },
    { id: "navy-yard", name: "Navy Yard", neighborhood: "Navy Yard", lat: 39.8895, lng: -75.174 },
    { id: "fdr", name: "FDR Park", neighborhood: "South Philadelphia", lat: 39.8995, lng: -75.186 },
    { id: "penn", name: "Penn", neighborhood: "University City", lat: 39.9522, lng: -75.1932 },
    { id: "eastern-state", name: "Eastern State", neighborhood: "Fairmount", lat: 39.9684, lng: -75.1727 },
    { id: "brewerytown", name: "Brewerytown", neighborhood: "Brewerytown", lat: 39.9745, lng: -75.181 },
    { id: "broad-girard", name: "Broad & Girard", neighborhood: "Francisville", lat: 39.9722, lng: -75.1596 },
    { id: "temple", name: "Temple University", neighborhood: "North Philadelphia", lat: 39.9812, lng: -75.1554 },
    { id: "nolibs", name: "Northern Liberties", neighborhood: "Northern Liberties", lat: 39.9675, lng: -75.1425 },
    { id: "fishtown", name: "Fishtown", neighborhood: "Fishtown", lat: 39.9692, lng: -75.134 }
  ];

  var ZONE_PALETTE = [
    "#dbeafe", "#dcfce7", "#fce7f3", "#fef3c7", "#e0e7ff", "#ffedd5",
    "#ccfbf1", "#fae8ff", "#fee2e2", "#ecfccb", "#cffafe", "#f3e8ff",
    "#fed7aa", "#d1fae5", "#e2e8f0", "#fde68a", "#fbcfe8", "#bfdbfe"
  ];

  var NEIGHBORHOOD_ZONES = (function () {
    var seen = {};
    var out = [];
    LANDMARKS.forEach(function (lm) {
      var name = lm.neighborhood || lm.name;
      if (seen[name]) return;
      seen[name] = true;
      out.push({
        name: name,
        lat: lm.lat,
        lng: lm.lng,
        radiusM: 780,
        color: ZONE_PALETTE[out.length % ZONE_PALETTE.length]
      });
    });
    return out;
  })();

  var SOURCE_LABEL = { landmark: "Landmark", cafe: "Cafe", date: "Date" };
  var SOURCE_COLOR = { landmark: "#14532d", cafe: "#c2410c", date: "#9f1239" };

  var state = {
    appView: "directions",
    mode: "start",
    xFirst: true,
    start: null,
    end: null,
    searchPoint: null,
    locating: false,
    sheet: "compact",
    layers: { hoods: false, landmarks: true, cafes: false, dates: false },
    query: "",
    step: "start",
    picker: null,
    hoodPicker: null
  };

  var catalog = [];
  var byId = {};
  var savedRaw = null;
  var slotTouched = { start: false, end: false };
  var map = null;
  var tileLayer = null;
  var tileSourceIndex = 0;
  var tileErrorCount = 0;
  var basemapLayer = null;
  var axisLayer = null;
  var tickLayer = null;
  var neighborhoodLayer = null;
  var waterLayer = null;
  var hoodGeoLayer = null;
  var routeLayer = null;
  var pickerLayer = null;
  var basemapStyleKey = "";
  var mapRefreshTimer = null;
  var hoodCanvasRenderer = null;

  var MAP_TILE_URLS = [
    "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    "https://maps.wikimedia.org/osm-intl/{z}/{x}/{y}.png"
  ];
  var pinGroups = {};
  var ignoreMapClickUntil = 0;
  var toastTimer = null;
  var framedKey = "";

  var sheet = document.getElementById("sheet");
  var hereBtn = document.getElementById("hereBtn");
  var hereBtnLabel = document.getElementById("hereBtnLabel");
  var searchInput = document.getElementById("searchInput");
  var resultsEl = document.getElementById("results");
  var live = document.getElementById("live");

  function inRegion(lat, lng) {
    if (typeof PhillyWalkMap !== "undefined" && PhillyWalkMap.contains) {
      return PhillyWalkMap.contains(lat, lng);
    }
    return lat >= 39.878 && lat <= 39.992 && lng >= -75.222 && lng <= -75.114;
  }

  function fromEN(eastM, northM) {
    return {
      lat: ORIGIN.lat + northM / M_PER_DEG_LAT,
      lng: ORIGIN.lng + eastM / M_PER_DEG_LNG
    };
  }

  function toXY(lat, lng) {
    var east = (lng - ORIGIN.lng) * M_PER_DEG_LNG;
    var north = (lat - ORIGIN.lat) * M_PER_DEG_LAT;
    return {
      x: east * X_HAT.e + north * X_HAT.n,
      y: east * Y_HAT.e + north * Y_HAT.n
    };
  }

  function fromXY(xM, yM) {
    return fromEN(xM * X_HAT.e + yM * Y_HAT.e, xM * X_HAT.n + yM * Y_HAT.n);
  }

  function round1(n) {
    return Math.round(n * 10) / 10;
  }

  function formatBlocks(n) {
    var v = Math.round(Math.abs(n) * 10) / 10;
    var s = v.toFixed(1);
    if (s.slice(-2) === ".0") s = s.slice(0, -2);
    return s;
  }

  function blocksLabel(n) {
    var s = formatBlocks(n);
    var v = parseFloat(s, 10);
    return s + (v === 1 ? " block" : " blocks");
  }

  function formatSigned(n) {
    var v = round1(n);
    if (Math.abs(v) < 0.05) return "0";
    return (v > 0 ? "+" : "\u2212") + formatBlocks(v);
  }

  function formatDist(meters) {
    var miles = meters / MI;
    if (miles >= 0.1) return miles.toFixed(miles >= 10 ? 1 : 2) + " mi";
    var feet = Math.round((meters * 3.28084) / 10) * 10;
    return feet + " ft";
  }

  function blocksOf(lat, lng) {
    var xy = toXY(lat, lng);
    return { x: round1(xy.x / BLOCK_M), y: round1(xy.y / BLOCK_M), raw: xy };
  }

  function sideWords(xB, yB) {
    var x = Math.abs(xB) < 0.05
      ? "on Broad"
      : formatBlocks(xB) + " blocks " + (xB > 0 ? "east" : "west") + " of Broad";
    var y = Math.abs(yB) < 0.05
      ? "on Market"
      : formatBlocks(yB) + " blocks " + (yB > 0 ? "north" : "south") + " of Market";
    return x + " \u00b7 " + y;
  }

  function toast(msg) {
    var el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2800);
  }

  function sheetLevel() {
    if (document.body.classList.contains("sheet-hidden")) return "hidden";
    if (document.body.classList.contains("sheet-full")) return "full";
    return "compact";
  }

  function sheetHeight() {
    if (document.body.classList.contains("sheet-hidden")) return 0;
    return sheet ? sheet.offsetHeight : 118;
  }

  function mapPadding() {
    var top = 40;
    var bottom = 24;
    return {
      paddingTopLeft: [24, top],
      paddingBottomRight: [24, bottom]
    };
  }

  function syncSheetHeight() {
    var h = sheetHeight();
    document.documentElement.style.setProperty("--sheet-h", h + "px");
  }

  function readSaved() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var p = JSON.parse(raw);
      if (!p || typeof p !== "object") return null;
      return p;
    } catch (e) {
      return null;
    }
  }

  function persistable(pt) {
    if (!pt || pt.kind === "here") return null;
    if (pt.kind === "place" && pt.id) return { kind: "place", id: pt.id };
    if (pt.kind === "pin" && isFinite(pt.lat) && isFinite(pt.lng)) {
      return { kind: "pin", lat: pt.lat, lng: pt.lng, label: pt.label || "Dropped pin" };
    }
    return null;
  }

  function save() {
    var start = persistable(state.start);
    var end = persistable(state.end);
    var layersDefault = state.layers.landmarks && !state.layers.cafes && !state.layers.dates;
    var layersHoodDefault = !state.layers.hoods;
    var sheetDefault = state.sheet === "compact";
    var viewDefault = state.appView === "directions";
    var searchDefault = !state.searchPoint;
    if (!start && !end && state.xFirst && layersDefault && layersHoodDefault && sheetDefault && viewDefault && searchDefault) {
      try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignore */ }
      return;
    }
    var payload = {
      version: 1,
      appView: state.appView === "search" ? "search" : "directions",
      xFirst: !!state.xFirst,
      sheet: state.sheet === "full" || state.sheet === "hidden" ? state.sheet : "compact",
      start: start,
      end: end,
      searchPoint: persistable(state.searchPoint),
      layers: {
        hoods: !!state.layers.hoods,
        landmarks: !!state.layers.landmarks,
        cafes: !!state.layers.cafes,
        dates: !!state.layers.dates
      }
    };
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(payload)); } catch (e) { /* ignore */ }
  }

  function materialize(saved) {
    if (!saved || typeof saved !== "object") return null;
    if (saved.kind === "pin" && isFinite(saved.lat) && isFinite(saved.lng) && inRegion(saved.lat, saved.lng)) {
      return { kind: "pin", lat: saved.lat, lng: saved.lng, label: saved.label || "Dropped pin" };
    }
    if (saved.kind === "place" && saved.id && byId[saved.id]) return pointFromPlace(byId[saved.id]);
    return null;
  }

  function applySaved() {
    if (!savedRaw) return;
    if (!slotTouched.start && !state.start) {
      var start = materialize(savedRaw.start);
      if (start) state.start = start;
    }
    if (!slotTouched.end && !state.end) {
      var end = materialize(savedRaw.end);
      if (end) state.end = end;
    }
    if (savedRaw.searchPoint && !state.searchPoint) {
      var sp = materialize(savedRaw.searchPoint);
      if (sp) state.searchPoint = sp;
    }
  }

  function isSearchView() {
    return state.appView === "search";
  }

  function applyAppViewUi() {
    document.body.classList.toggle("app-view-search", isSearchView());
    document.body.classList.toggle("app-view-directions", !isSearchView());
    var vd = document.getElementById("viewDirections");
    var vs = document.getElementById("viewSearch");
    if (vd) {
      vd.classList.toggle("on", !isSearchView());
      vd.setAttribute("aria-selected", !isSearchView() ? "true" : "false");
    }
    if (vs) {
      vs.classList.toggle("on", isSearchView());
      vs.setAttribute("aria-selected", isSearchView() ? "true" : "false");
    }
    var label = document.getElementById("searchInputLabel");
    if (label) {
      label.textContent = isSearchView() ? "Find a place on the grid" : "Search a place";
    }
  }

  function setAppView(view) {
    view = view === "search" ? "search" : "directions";
    if (state.appView === view) return;
    state.appView = view;
    framedKey = "";
    save();
    applyAppViewUi();
    renderSheet();
    renderMapOverlay(true);
  }

  function pointFromPlace(p) {
    return {
      kind: "place",
      id: p.id,
      lat: p.lat,
      lng: p.lng,
      label: p.name,
      source: p.source
    };
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function setMode(mode) {
    state.mode = mode === "end" ? "end" : "start";
    state.step = state.mode;
    renderSheet();
  }
  function guideStepForState() {
    if (state.start && state.end) return "result";
    return state.start ? "end" : "start";
  }
  function setPicker(picker) {
    if (picker === "hoods") { openHoodPicker(); return; }
    state.picker = state.picker === picker ? null : picker;
    if (state.picker === "search") setSheetLevel("full");
    renderSheet();
    if (state.picker === "search") setTimeout(function () { searchInput.focus(); }, 60);
    if (state.picker === "pin") toast("Tap the map to drop your " + state.step + " pin");
  }


  /* v16: neighborhood map picker — named polygons on the big map, tap area or anywhere. */
  function hoodEntries() {
    var geo = typeof PhillyHoods !== "undefined" ? PhillyHoods.getLoaded() : null;
    var seen = {};
    var out = [];
    if (geo && geo.features && geo.features.length) {
      geo.features.forEach(function (f) {
        var name = f.properties && f.properties.name;
        if (!name || seen[name]) return;
        var c = PhillyHoods.labelPointForFeature(f);
        if (!c) return;
        seen[name] = true;
        out.push({ name: hoodDisplayName(name), lat: c.lat, lng: c.lng });
      });
      out.sort(function (a, b) { return a.name.localeCompare(b.name); });
      return out;
    }
    return NEIGHBORHOOD_ZONES.map(function (z) { return { name: z.name, lat: z.lat, lng: z.lng }; });
  }
  function openHoodPicker() {
    if (state.hoodPicker) { closeHoodPicker(false); return; }
    var slot = state.step === "end" ? "end" : "start";
    state.hoodPicker = { slot: slot, view: "map", pending: null, prevHoods: !!state.layers.hoods };
    state.picker = "hoods";
    document.body.classList.add("hood-picker-open");
    document.getElementById("hoodPicker").hidden = false;
    document.getElementById("hoodPickerTitle").textContent =
      slot === "end" ? "Where to? Pick a neighborhood" : "Start: pick a neighborhood";
    if (!state.layers.hoods) { state.layers.hoods = true; }
    applyHoodLayer();
    if (typeof PhillyHoods !== "undefined") {
      PhillyHoods.load().then(function () {
        drawNeighborhoods(true);
        renderHoodPickerList();
      });
    }
    renderHoodPicker();
    renderSheet();
    setTimeout(function () {
      if (!map) return;
      map.invalidateSize();
      map.setView([39.9505, -75.1575], Math.max(map.getZoom(), 13), { animate: true });
      drawNeighborhoods(true);
    }, 60);
  }
  function closeHoodPicker(confirmed) {
    var hp = state.hoodPicker;
    if (!hp) return;
    state.hoodPicker = null;
    if (state.picker === "hoods") state.picker = null;
    document.body.classList.remove("hood-picker-open");
    document.getElementById("hoodPicker").hidden = true;
    if (pickerLayer) pickerLayer.clearLayers();
    if (state.layers.hoods !== hp.prevHoods) {
      state.layers.hoods = hp.prevHoods;
      applyHoodLayer();
    } else {
      drawNeighborhoods(true);
    }
    if (!confirmed) { renderSheet(); }
    setTimeout(function () { if (map) map.invalidateSize(); }, 60);
  }
  function setHoodPending(pending) {
    var hp = state.hoodPicker;
    if (!hp) return;
    if (hp.pending && pending && hp.pending.label === pending.label &&
        Math.abs(hp.pending.lat - pending.lat) < 1e-9 && Math.abs(hp.pending.lng - pending.lng) < 1e-9) {
      confirmHoodPending();
      return;
    }
    hp.pending = pending;
    renderHoodPicker();
    drawNeighborhoods(true);
  }
  function confirmHoodPending() {
    var hp = state.hoodPicker;
    if (!hp || !hp.pending) return;
    var point = {
      kind: hp.pending.kind === "hood" ? "place" : "pin",
      lat: hp.pending.lat,
      lng: hp.pending.lng,
      label: hp.pending.label,
      neighborhood: hp.pending.neighborhood || ""
    };
    var slot = hp.slot;
    closeHoodPicker(true);
    setSlot(slot, point);
  }
  function renderHoodPicker() {
    var hp = state.hoodPicker;
    if (!hp) return;
    document.getElementById("hoodViewMap").classList.toggle("on", hp.view === "map");
    document.getElementById("hoodViewList").classList.toggle("on", hp.view === "list");
    var grid = document.getElementById("hoodGrid");
    grid.hidden = hp.view !== "list";
    if (hp.view === "list") renderHoodPickerList();
    var bar = document.getElementById("hoodConfirm");
    if (!hp.pending) {
      bar.hidden = true;
    } else {
      var b = blocksOf(hp.pending.lat, hp.pending.lng);
      var text = hp.pending.label + " (" + formatSigned(b.x) + ", " + formatSigned(b.y) + ")";
      if (hp.pending.kind === "pin" && hp.pending.neighborhood) {
        text += " \\u00b7 near " + hp.pending.neighborhood;
      }
      text += " \\u00b7 tap again or Use this for your " + hp.slot;
      document.getElementById("hoodConfirmText").textContent = text;
      bar.hidden = false;
    }
    if (pickerLayer) {
      pickerLayer.clearLayers();
      if (hp.pending) {
        L.circleMarker([hp.pending.lat, hp.pending.lng], {
          radius: 10, color: "#ffffff", weight: 3,
          fillColor: hp.slot === "end" ? "#c2410c" : "#1d4ed8", fillOpacity: 1, interactive: false
        }).addTo(pickerLayer);
      }
    }
    Array.prototype.forEach.call(grid.querySelectorAll("[data-hood-name]"), function (btn) {
      btn.classList.toggle("on", !!(hp.pending && hp.pending.label === btn.getAttribute("data-hood-name")));
    });
  }
  function renderHoodPickerList() {
    var grid = document.getElementById("hoodGrid");
    var entries = hoodEntries();
    grid.innerHTML = entries.map(function (z) {
      var b = blocksOf(z.lat, z.lng);
      return '<button type="button" class="hood-opt" data-hood-name="' + esc(z.name) +
        '" data-lat="' + z.lat + '" data-lng="' + z.lng + '"><strong>' + esc(z.name) +
        '</strong><small>(' + formatSigned(b.x) + ", " + formatSigned(b.y) + ")</small></button>";
    }).join("");
    if (state.hoodPicker && state.hoodPicker.pending) renderHoodPickerSelectionOnly();
  }
  function renderHoodPickerSelectionOnly() {
    var hp = state.hoodPicker;
    var grid = document.getElementById("hoodGrid");
    Array.prototype.forEach.call(grid.querySelectorAll("[data-hood-name]"), function (btn) {
      btn.classList.toggle("on", !!(hp && hp.pending && hp.pending.label === btn.getAttribute("data-hood-name")));
    });
  }
  function hoodPickerMapTap(latlng) {
    var geo = typeof PhillyHoods !== "undefined" ? PhillyHoods.getLoaded() : null;
    var hit = null;
    if (geo && geo.features) {
      for (var i = 0; i < geo.features.length; i++) {
        if (PhillyHoods.featureContains(geo.features[i], latlng.lng, latlng.lat)) { hit = geo.features[i]; break; }
      }
    }
    if (hit) {
      var name = hoodDisplayName(hit.properties.name);
      var c = PhillyHoods.labelPointForFeature(hit) || latlng;
      setHoodPending({ kind: "hood", lat: c.lat, lng: c.lng, label: name, neighborhood: name });
      return;
    }
    var near = typeof PhillyHoods !== "undefined" ? PhillyHoods.hoodAt(latlng.lat, latlng.lng) : null;
    setHoodPending({
      kind: "pin", lat: latlng.lat, lng: latlng.lng,
      label: "Dropped pin", neighborhood: near ? hoodDisplayName(near) : ""
    });
  }

  function setSearchPoint(point) {
    if (point && !inRegion(point.lat, point.lng)) {
      toast("That spot is outside this Philadelphia region.");
      return;
    }
    state.searchPoint = point;
    save();
    renderSheet();
    renderMapOverlay(true);
  }

  function clearSearchPoint() {
    state.searchPoint = null;
    save();
    renderSheet();
    renderMapOverlay(false);
    if (!state.searchPoint) fitRegion(true);
  }

  function setMapTarget(point) {
    if (isSearchView()) setSearchPoint(point);
    else setSlot(state.mode, point);
  }

  function setSlot(slot, point) {
    if (point && !inRegion(point.lat, point.lng)) {
      toast("That spot is outside this Philadelphia region.");
      return;
    }
    slotTouched[slot] = true;
    state[slot] = point;
    state.picker = null;
    state.step = guideStepForState();
    state.mode = state.step === "result" ? slot : state.step;
    if (state.step === "result") setSheetLevel("compact");
    save();
    renderSheet();
    renderMapOverlay(true);
    if (live) {
      var text = document.getElementById("dirLine");
      live.textContent = text && !document.getElementById("change").hidden ? text.textContent : "";
    }
  }

  function clearSlot(slot) {
    slotTouched[slot] = true;
    state[slot] = null;
    state.step = slot; state.mode = slot; state.picker = null;
    save();
    renderSheet();
    renderMapOverlay(false);
    if (!state.start && !state.end) fitRegion(true);
  }

  function clearAll() {
    slotTouched.start = true;
    slotTouched.end = true;
    state.start = null;
    state.end = null;
    state.mode = "start"; state.step = "start"; state.picker = null;
    framedKey = "";
    searchInput.value = "";
    state.query = "";
    renderResults();
    save();
    renderSheet();
    renderMapOverlay(false);
    fitRegion(true);
    toast("Cleared — pick your start spot");
  }

  function fitRegion(animate) {
    if (!map || typeof PhillyWalkMap === "undefined") return;
    var pad = mapPadding();
    map.fitBounds(PhillyWalkMap.latLngBounds(), {
      paddingTopLeft: pad.paddingTopLeft,
      paddingBottomRight: pad.paddingBottomRight,
      maxZoom: 12,
      animate: !!animate
    });
  }

  function mapViewValid() {
    if (!map || typeof PhillyWalkMap === "undefined") return false;
    var c = map.getCenter();
    var z = map.getZoom();
    if (!c || !isFinite(c.lat) || !isFinite(c.lng) || !isFinite(z) || z < PhillyWalkMap.minZoom) {
      return false;
    }
    return PhillyWalkMap.contains(c.lat, c.lng);
  }

  function ensureMapView() {
    if (!map || typeof PhillyWalkMap === "undefined") return;
    if (mapViewValid()) return;
    map.setView(
      [PhillyWalkMap.center.lat, PhillyWalkMap.center.lng],
      PhillyWalkMap.defaultZoom,
      { animate: false }
    );
  }

  function attachTileLayer(urlIndex) {
    if (!map || typeof L === "undefined") return;
    tileSourceIndex = urlIndex;
    tileErrorCount = 0;
    if (tileLayer) {
      map.removeLayer(tileLayer);
      tileLayer = null;
    }
    var url = MAP_TILE_URLS[urlIndex];
    tileLayer = L.tileLayer(url, {
      maxZoom: 19,
      subdomains: url.indexOf("{s}") >= 0 ? "abc" : "",
      attribution: "&copy; OpenStreetMap",
      crossOrigin: true
    });
    tileLayer.on("tileerror", function () {
      tileErrorCount += 1;
      if (tileErrorCount >= 4 && tileSourceIndex + 1 < MAP_TILE_URLS.length) {
        attachTileLayer(tileSourceIndex + 1);
        toast("Map tiles: trying alternate source\u2026");
      }
    });
    tileLayer.addTo(map);
  }

  function drawVectorBasemap(force) {
    if (!basemapLayer || !map) return;
    var key = state.layers.hoods ? "hoods" : "streets";
    if (!force && key === basemapStyleKey) return;
    basemapStyleKey = key;
    basemapLayer.clearLayers();
    /* Streets: no fill/grid overlay — OSM tiles must stay visible (canvas grid was a white sheet on iOS). */
    if (!state.layers.hoods) return;
  }

  function syncMapView(animate) {
    if (!map) return;
    map.invalidateSize(true);
    ensureMapView();
    if (state.start && state.end) frameRoute();
    else if (state.start || state.end) frameRoute();
    else fitRegion(animate !== false);
    ensureMapView();
  }

  function scheduleMapRefresh() {
    if (!map) return;
    if (mapRefreshTimer) clearTimeout(mapRefreshTimer);
    mapRefreshTimer = setTimeout(function () {
      mapRefreshTimer = null;
      syncMapView(false);
    }, 60);
  }

  function clearHoodLayers() {
    hoodGeoLayer = null;
    if (neighborhoodLayer) neighborhoodLayer.clearLayers();
    if (waterLayer) waterLayer.clearLayers();
  }

  function hoodLabelRank(feature) {
    var rings = typeof PhillyHoods !== "undefined" ? PhillyHoods.ringsOf(feature) : [];
    return rings[0] ? rings[0].length : 0;
  }

  function syncHoodToggleUi() {
    document.body.classList.toggle("map-hoods-on", !!state.layers.hoods);
    ["layerHoods", "layerHoodsMap"].forEach(function (id) {
      var btn = document.getElementById(id);
      if (!btn) return;
      btn.classList.toggle("on", !!state.layers.hoods);
      btn.setAttribute("aria-pressed", state.layers.hoods ? "true" : "false");
    });
  }

  function applyHoodLayer() {
    syncHoodToggleUi();
    if (!map) return;
    if (tileLayer) {
      tileLayer.setOpacity(state.layers.hoods ? 0.2 : 1);
      if (!map.hasLayer(tileLayer)) tileLayer.addTo(map);
    }
    drawVectorBasemap(true);
    if (!state.layers.hoods) {
      clearHoodLayers();
      renderPins();
      return;
    }
    if (typeof PhillyHoods !== "undefined") {
      PhillyHoods.load().then(function () {
        drawNeighborhoods(true);
        renderPins();
      });
    }
  }

  function toggleHoodsLayer(ev) {
    if (state.hoodPicker) return;
    if (ev && ev.stopPropagation) ev.stopPropagation();
    if (ev && ev.preventDefault) ev.preventDefault();
    state.layers.hoods = !state.layers.hoods;
    save();
    applyHoodLayer();
    scheduleMapRefresh();
    drawTicks();
    toast(state.layers.hoods ? "Neighborhoods on" : "Neighborhoods off");
  }

  function applySheetClasses() {
    document.body.classList.remove("sheet-collapsed", "sheet-compact", "sheet-full", "sheet-hidden");
    if (state.sheet === "hidden") {
      document.body.classList.add("sheet-hidden");
    } else if (state.sheet === "full") {
      document.body.classList.add("sheet-full");
    } else {
      document.body.classList.add("sheet-compact");
    }
    var btn = document.getElementById("sheetToggle");
    var reveal = document.getElementById("sheetReveal");
    if (btn) {
      if (state.sheet === "hidden") {
        btn.textContent = "Panel";
        btn.setAttribute("aria-expanded", "false");
      } else if (state.sheet === "compact") {
        btn.textContent = "Panel";
        btn.setAttribute("aria-expanded", "false");
      } else {
        btn.textContent = "Map";
        btn.setAttribute("aria-expanded", "true");
      }
    }
    var hiddenBar = document.getElementById("sheetHiddenBar");
    if (hiddenBar) hiddenBar.hidden = state.sheet !== "hidden";
  }

  function setSheetLevel(level) {
    if (level !== "hidden" && level !== "full" && level !== "compact") level = "compact";
    if (state.sheet === level) return;
    state.sheet = level;
    framedKey = "";
    applySheetClasses();
    save();
    syncSheetHeight();
    if (map) {
      requestAnimationFrame(function () {
        syncMapView(false);
        if (state.start || state.end || state.searchPoint) renderMapOverlay(true);
        else fitRegion(false);
      });
    }
  }

  function cycleSheetToggle() {
    if (state.sheet === "hidden") setSheetLevel("compact");
    else if (state.sheet === "compact") setSheetLevel("full");
    else setSheetLevel("compact");
  }

  function bindSheetDrag() {
    var grab = document.querySelector(".sheet-grab");
    if (!grab || !sheet) return;
    var startY = 0;
    var dragging = false;
    function onStart(y) {
      dragging = true;
      startY = y;
    }
    function onEnd(y) {
      if (!dragging) return;
      dragging = false;
      var dy = y - startY;
      if (dy > 56) {
        if (state.sheet === "full") setSheetLevel("compact");
        else if (state.sheet === "compact") setSheetLevel("hidden");
      } else if (dy < -48) {
        if (state.sheet === "compact") setSheetLevel("full");
        else if (state.sheet === "hidden") setSheetLevel("compact");
      }
    }
    grab.addEventListener("touchstart", function (e) {
      if (!e.touches[0]) return;
      onStart(e.touches[0].clientY);
    }, { passive: true });
    grab.addEventListener("touchend", function (e) {
      var t = e.changedTouches[0];
      if (t) onEnd(t.clientY);
    });
    grab.addEventListener("mousedown", function (e) {
      onStart(e.clientY);
      function up(ev) {
        onEnd(ev.clientY);
        window.removeEventListener("mouseup", up);
      }
      window.addEventListener("mouseup", up);
    });
  }

  function swapSlots() {
    slotTouched.start = true;
    slotTouched.end = true;
    var tmp = state.start;
    state.start = state.end;
    state.end = tmp;
    state.step = guideStepForState(); state.picker = null;
    save();
    renderSheet();
    renderMapOverlay(true);
  }

  function cardinalDir(blocks, axis) {
    if (axis === "x") return blocks > 0 ? "east" : "west";
    return blocks > 0 ? "north" : "south";
  }

  function axisLandmark(blocks, axis, startYBlocks) {
    if (Math.abs(blocks) < 0.05) return null;
    if (axis === "x") {
      return blocks > 0 ? "towards the Delaware River" : "towards the Schuylkill";
    }
    if (blocks > 0) {
      return startYBlocks < 0 ? "towards City Hall" : "towards North Philadelphia";
    }
    return startYBlocks > 0 ? "towards City Hall" : "towards South Philadelphia";
  }

  function shiftDir(blocks, axis) {
    if (Math.abs(blocks) < 0.05) return axis === "x" ? "no east\u2013west shift" : "no north\u2013south shift";
    return axis === "x" ? ("to the " + cardinalDir(blocks, "x")) : cardinalDir(blocks, "y");
  }
  function shiftTowards(blocks, axis, startYBlocks) {
    return axisLandmark(blocks, axis, startYBlocks) || "";
  }
  function compassSummary(dx, dy, a, b) {
    var dirs = [["east",1,0],["northeast",1,1],["north",0,1],["northwest",-1,1],["west",-1,0],["southwest",-1,-1],["south",0,-1],["southeast",1,-1]];
    var arrows = {east:"\u2192",northeast:"\u2197",north:"\u2191",northwest:"\u2196",west:"\u2190",southwest:"\u2199",south:"\u2193",southeast:"\u2198"};
    if (Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05) return "You are already there.";
    var ang = Math.atan2(dy, dx), best = dirs[0], bd = 99;
    dirs.forEach(function (d) { var diff = Math.abs(Math.atan2(d[2], d[1]) - ang); if (diff > Math.PI) diff = 2*Math.PI-diff; if (diff < bd) { bd = diff; best = d; } });
    var parts = [arrows[best[0]] + " Head " + best[0] + " overall"];
    if ((a.x < -0.05 && b.x > 0.05) || (a.x > 0.05 && b.x < -0.05)) parts.push("you cross Broad (x = 0)");
    if ((a.y < -0.05 && b.y > 0.05) || (a.y > 0.05 && b.y < -0.05)) parts.push("you cross Market (y = 0)");
    var lm = landmarkSummary(dx, dy, a.y);
    if (lm) parts.push(lm);
    return parts.join(" \u00b7 ");
  }
  function shiftWords(blocks, axis, startYBlocks) {
    if (Math.abs(blocks) < 0.05) {
      return axis === "x" ? "no east\u2013west shift" : "no north\u2013south shift";
    }
    var card = axis === "x" ? ("to the " + cardinalDir(blocks, "x")) : cardinalDir(blocks, "y");
    var land = axisLandmark(blocks, axis, startYBlocks);
    return land ? card + " \u00b7 " + land : card;
  }

  function travelSummary(dx, dy) {
    var parts = [];
    if (Math.abs(dy) >= 0.05) {
      parts.push(cardinalDir(dy, "y") + " " + blocksLabel(dy));
    }
    if (Math.abs(dx) >= 0.05) {
      var ew = cardinalDir(dx, "x") + " " + blocksLabel(dx);
      if (parts.length) ew = "and to the " + ew;
      else ew = "to the " + ew;
      parts.push(ew);
    }
    return parts.join(" ");
  }

  function capitalizeWord(s) {
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  }

  function movementPoetry(dx, dy, startYBlocks) {
    var lines = [];
    if (Math.abs(dy) >= 0.05) {
      var yLand = axisLandmark(dy, "y", startYBlocks);
      lines.push(capitalizeWord(cardinalDir(dy, "y")) + (yLand ? " · " + yLand : ""));
    }
    if (Math.abs(dx) >= 0.05) {
      var xLand = axisLandmark(dx, "x", startYBlocks);
      var bit = "To the " + cardinalDir(dx, "x") + " · across Broad from where you are";
      if (xLand) bit += " · " + xLand;
      lines.push(bit);
    }
    return lines.join("\n");
  }

  function landmarkSummary(dx, dy, startYBlocks) {
    var parts = [];
    if (Math.abs(dy) >= 0.05) {
      var yLand = axisLandmark(dy, "y", startYBlocks);
      if (yLand) parts.push(yLand);
    }
    if (Math.abs(dx) >= 0.05) {
      var xLand = axisLandmark(dx, "x", startYBlocks);
      if (xLand) parts.push(xLand);
    }
    return parts.join(" and ");
  }

  function orderedLegPhrase(blocks, axis, startYBlocks) {
    if (Math.abs(blocks) < 0.05) return null;
    var card = axis === "x" ? ("to the " + cardinalDir(blocks, "x")) : cardinalDir(blocks, "y");
    var land = axisLandmark(blocks, axis, startYBlocks);
    var meters = Math.abs(blocks) * BLOCK_M;
    var dist = blocksLabel(blocks) + " (" + formatDist(meters) + ")";
    return card + " " + dist + (land ? " \u00b7 " + land : "");
  }

  function describeChange(a, b, opts) {
    opts = opts || {};
    var A = blocksOf(a.lat, a.lng);
    var B = blocksOf(b.lat, b.lng);
    var dx = round1(B.x - A.x);
    var dy = round1(B.y - A.y);
    var summary = travelSummary(dx, dy);
    var landmarks = landmarkSummary(dx, dy, A.y);
    var xLeg = orderedLegPhrase(dx, "x", A.y);
    var yLeg = orderedLegPhrase(dy, "y", A.y);
    var xFirst = typeof opts.xFirst === "boolean" ? opts.xFirst : state.xFirst;
    var first = xFirst ? xLeg : yLeg;
    var second = xFirst ? yLeg : xLeg;
    var sentence;
    if (summary && landmarks) {
      sentence = "Go " + summary + " \u2014 " + landmarks + ".";
    } else if (summary) {
      sentence = "Go " + summary + ".";
    } else if (first && second) {
      sentence = "Go " + first + ", then " + second + ".";
    } else if (first || second) {
      sentence = "Go " + (first || second) + ".";
    } else {
      sentence = "You are already on the same grid point.";
    }
    var gridM = (Math.abs(dx) + Math.abs(dy)) * BLOCK_M;
    var straight = (typeof PhillyWalkMap !== "undefined" && PhillyWalkMap.haversineMeters)
      ? PhillyWalkMap.haversineMeters(a.lat, a.lng, b.lat, b.lng)
      : Math.hypot(B.raw.x - A.raw.x, B.raw.y - A.raw.y);
    var pace = (typeof PhillyWalkMap !== "undefined" && PhillyWalkMap.WALK_M_PER_MIN) || WALK_M_PER_MIN;
    var minutes = Math.round(gridM / pace);
    var time = minutes < 1 ? "under a minute" : "about " + minutes + " min";
    var meta = formatDist(gridM) + " on the two shifts \u00b7 " + time + " \u00b7 " + formatDist(straight) + " straight";
    return { dx: dx, dy: dy, sentence: sentence, meta: meta };
  }

  function cornerOf(a, b, xFirst) {
    var A = toXY(a.lat, a.lng);
    var B = toXY(b.lat, b.lng);
    var xf = typeof xFirst === "boolean" ? xFirst : state.xFirst;
    return xf ? fromXY(B.x, A.y) : fromXY(A.x, B.y);
  }

  function fillPointBody(el, slot, point) {
    var k = slot === "start" ? "Start" : "End";
    if (!point) {
      el.innerHTML = '<span class="point-k">' + k + "</span>" +
        '<span class="point-name">' + (slot === state.mode ? "Tap the map" : "Not set") + "</span>" +
        '<span class="point-words">Search, tap a pin, or use Where am I for the start.</span>';
      return;
    }
    var b = blocksOf(point.lat, point.lng);
    el.innerHTML = '<span class="point-k">' + k + "</span>" +
      '<span class="point-name">' + esc(point.label) + "</span>" +
      '<span class="point-xy">(x, y) = (' + formatSigned(b.x) + ", " + formatSigned(b.y) + ")</span>" +
      '<span class="point-words">' + esc(sideWords(b.x, b.y)) + "</span>";
  }

  function fillSearchSpotBody() {
    var el = document.getElementById("searchSpotBody");
    var clearBtn = document.getElementById("searchSpotClear");
    if (!el) return;
    if (!state.searchPoint) {
      el.innerHTML =
        '<span class="spot-k">Grid position</span>' +
        '<span class="spot-name">Tap the map, search, or Where am I</span>' +
        '<span class="spot-words">Coordinates are blocks from City Hall along Market (x) and Broad (y).</span>';
      if (clearBtn) clearBtn.hidden = true;
      return;
    }
    var p = state.searchPoint;
    var b = blocksOf(p.lat, p.lng);
    el.innerHTML =
      '<span class="spot-k">Grid position</span>' +
      '<span class="spot-name">' + esc(p.label) + "</span>" +
      '<span class="spot-xy">(x, y) = (' + formatSigned(b.x) + ", " + formatSigned(b.y) + ")</span>" +
      '<span class="spot-words">' + esc(sideWords(b.x, b.y)) + "</span>";
    if (clearBtn) clearBtn.hidden = false;
  }

  function renderGuide() {
    var step = state.step;
    var title = document.getElementById("guideTitle");
    var stepEl = document.getElementById("guideStep");
    var back = document.getElementById("guideBack");
    var dots = document.getElementById("guideDots");
    var options = document.getElementById("guideOptions");
    var route = document.getElementById("guideRoute");
    var hint = document.getElementById("guideHint");
    var grid = document.getElementById("hoodGrid");
    if (!title) return;
    title.textContent = step === "start" ? "Pick your start spot" : step === "end" ? "Where do you want to go?" : "Walk this way";
    stepEl.textContent = step === "result" ? "Result" : "Step " + (step === "start" ? "1" : "2") + " of 2";
    back.hidden = step === "start";
    dots.innerHTML = "<i class=\"" + (step !== "end" ? "on" : "") + "\"></i><i class=\"" + (step !== "start" ? "on" : "") + "\"></i>";
    options.hidden = step === "result";
    route.hidden = step !== "result";
    [["guideSearch","search"],["guidePin","pin"]].forEach(function (pair) {
      document.getElementById(pair[0]).classList.toggle("on", state.picker === pair[1]);
    });
    document.getElementById("guideHoods").classList.toggle("on", !!state.hoodPicker);
    if (step === "result" && state.start && state.end) {
      [["guideStart", state.start, "Start"],["guideEnd", state.end, "End"]].forEach(function (t) {
        var b = blocksOf(t[1].lat, t[1].lng);
        document.getElementById(t[0]).innerHTML = "<span>" + t[2] + " \u270e</span><strong>" + esc(t[1].label) + "</strong><small>(" + formatSigned(b.x) + ", " + formatSigned(b.y) + ")</small>";
      });
    }
    hint.hidden = !(state.picker === "pin" || state.picker === "search");
    hint.textContent = state.picker === "pin" ? "Tap the map to drop your " + step + " pin." :
      state.picker === "search" ? "Search below, then tap a result for your " + step + "." : "";
    if (grid && !state.hoodPicker) grid.hidden = true;
    var toolbar = document.querySelector(".sheet-toolbar");
    if (toolbar) toolbar.style.display = step === "result" || isSearchView() ? "" : "none";
  }
  function renderSheet() {
    applyAppViewUi();
    renderGuide();
    fillSearchSpotBody();
    document.getElementById("modeStart").classList.toggle("on", state.mode === "start");
    document.getElementById("modeEnd").classList.toggle("on", state.mode === "end");
    document.getElementById("modeStart").setAttribute("aria-selected", state.mode === "start" ? "true" : "false");
    document.getElementById("modeEnd").setAttribute("aria-selected", state.mode === "end" ? "true" : "false");
    document.getElementById("startPoint").classList.toggle("on", state.mode === "start");
    document.getElementById("endPoint").classList.toggle("on", state.mode === "end");
    fillPointBody(document.getElementById("startBody"), "start", state.start);
    fillPointBody(document.getElementById("endBody"), "end", state.end);
    document.getElementById("startClear").hidden = !state.start;
    document.getElementById("endClear").hidden = !state.end;
    document.getElementById("orderX").classList.toggle("on", state.xFirst);
    document.getElementById("orderY").classList.toggle("on", !state.xFirst);
    searchInput.placeholder = state.step === "end" ? "Search where you want to go" : "Search a start spot";

    var change = document.getElementById("change");
    if (!isSearchView() && state.step === "result" && state.start && state.end) {
      var d = describeChange(state.start, state.end);
      document.getElementById("dxN").textContent = formatSigned(d.dx);
      document.getElementById("dyN").textContent = formatSigned(d.dy);
      var startBlocks = blocksOf(state.start.lat, state.start.lng);
      var endBlocks = blocksOf(state.end.lat, state.end.lng);
      document.getElementById("dxW").textContent = shiftDir(d.dx, "x");
      document.getElementById("dxTowards").textContent = shiftTowards(d.dx, "x", startBlocks.y);
      document.getElementById("dyW").textContent = shiftDir(d.dy, "y");
      document.getElementById("dyTowards").textContent = shiftTowards(d.dy, "y", startBlocks.y);
      document.getElementById("compassLine").textContent = compassSummary(d.dx, d.dy, startBlocks, endBlocks);
      document.getElementById("dirLine").textContent = d.sentence;
      document.getElementById("metaLine").textContent = d.meta;
      var transformEl = document.getElementById("transformLine");
      if (transformEl) {
        transformEl.textContent =
          "(x, y) = (" + formatSigned(startBlocks.x) + ", " + formatSigned(startBlocks.y) + ") \u2192 (" +
          formatSigned(endBlocks.x) + ", " + formatSigned(endBlocks.y) + ")  \u00b7  " +
          movementPoetry(d.dx, d.dy, startBlocks.y).replace(/\n/g, "  \u00b7  ");
        transformEl.hidden = false;
      }
      change.hidden = false;
      if (sheet) sheet.scrollTop = 0;
    } else {
      change.hidden = true;
      var transformElOff = document.getElementById("transformLine");
      if (transformElOff) transformElOff.hidden = true;
    }
    syncChips();
    var clearAllBtn = document.getElementById("clearAllBtn");
    if (clearAllBtn) clearAllBtn.disabled = !state.start && !state.end;
    var clearSearchBtn = document.getElementById("clearSearchBtn");
    if (clearSearchBtn) clearSearchBtn.disabled = !state.searchPoint;
    requestAnimationFrame(syncSheetHeight);
  }

  function syncChips() {
    syncHoodToggleUi();
    var mapChips = [
      ["layerHoods", state.layers.hoods],
      ["layerLandmarks", state.layers.landmarks],
      ["layerCafes", state.layers.cafes],
      ["layerDates", state.layers.dates]
    ];
    mapChips.forEach(function (pair) {
      var el = document.getElementById(pair[0]);
      el.classList.toggle("on", pair[1]);
      el.setAttribute("aria-pressed", pair[1] ? "true" : "false");
    });
  }

  function markerIcon(className, html) {
    return L.divIcon({
      className: className,
      html: html,
      iconSize: [36, 18],
      iconAnchor: [18, 9]
    });
  }

  function ray(hat, sign) {
    var pts = [];
    var d;
    for (d = 40; d <= 20000; d += 40) {
      var ll = fromEN(hat.e * d * sign, hat.n * d * sign);
      if (!inRegion(ll.lat, ll.lng)) break;
      pts.push([ll.lat, ll.lng]);
    }
    return pts;
  }

  function drawAxes() {
    if (!axisLayer) return;
    axisLayer.clearLayers();
    var market = ray(X_HAT, -1).reverse().concat([[ORIGIN.lat, ORIGIN.lng]], ray(X_HAT, 1));
    var broad = ray(Y_HAT, -1).reverse().concat([[ORIGIN.lat, ORIGIN.lng]], ray(Y_HAT, 1));
    function stroke(latlngs, color) {
      L.polyline(latlngs, { color: "#ffffff", weight: 7, opacity: 0.9, interactive: false }).addTo(axisLayer);
      L.polyline(latlngs, { color: color, weight: 3.5, opacity: 0.95, interactive: false }).addTo(axisLayer);
    }
    stroke(market, "#15803d");
    stroke(broad, "#1d4ed8");

    L.circleMarker([ORIGIN.lat, ORIGIN.lng], {
      radius: 7,
      color: "#14532d",
      weight: 3,
      fillColor: "#ffffff",
      fillOpacity: 1,
      interactive: false
    }).addTo(axisLayer);

    L.marker(fromXY(15 * BLOCK_M, 2.4 * BLOCK_M), {
      interactive: false,
      icon: markerIcon("axis-tag market", "<span>x Market</span>")
    }).addTo(axisLayer);
    L.marker(fromXY(2.6 * BLOCK_M, 15 * BLOCK_M), {
      interactive: false,
      icon: markerIcon("axis-tag broad", "<span>y Broad</span>")
    }).addTo(axisLayer);

    var eastEnd = ray(X_HAT, 1);
    var northEnd = ray(Y_HAT, 1);
    if (eastEnd.length) {
      L.marker(eastEnd[eastEnd.length - 1], {
        interactive: false,
        icon: L.divIcon({
          className: "axis-arrow market",
          html: '<span style="transform:rotate(9deg);display:block">\u2192</span>',
          iconSize: [24, 24],
          iconAnchor: [12, 12]
        })
      }).addTo(axisLayer);
    }
    if (northEnd.length) {
      L.marker(northEnd[northEnd.length - 1], {
        interactive: false,
        icon: L.divIcon({
          className: "axis-arrow broad",
          html: '<span style="transform:rotate(9deg);display:block">\u2191</span>',
          iconSize: [24, 24],
          iconAnchor: [12, 12]
        })
      }).addTo(axisLayer);
    }

    drawTicks();
  }

  function tickStepForZoom() {
    if (!map) return 10;
    if (state.layers.hoods) return 20;
    var z = map.getZoom();
    if (z >= 15) return 5;
    if (z >= 13) return 10;
    return 20;
  }

  function drawTicks() {
    if (!tickLayer || !map) return;
    tickLayer.clearLayers();
    var step = tickStepForZoom();
    var b;
    addTick(0, 0, "origin");
    for (b = -80; b <= 80; b += step) {
      if (b === 0) continue;
      addTick(b, 0, "x");
      addTick(0, b, "y");
    }
  }

  function tickSegment(xBlocks, yBlocks, axis) {
    var cx = xBlocks * BLOCK_M;
    var cy = yBlocks * BLOCK_M;
    var half = 28;
    if (axis === "origin") return null;
    if (axis === "x") {
      return [fromXY(cx, cy - half), fromXY(cx, cy + half)];
    }
    return [fromXY(cx - half, cy), fromXY(cx + half, cy)];
  }

  function addTick(xBlocks, yBlocks, axis) {
    var ll = fromXY(xBlocks * BLOCK_M, yBlocks * BLOCK_M);
    if (!inRegion(ll.lat, ll.lng) && axis !== "origin") return;
    if (axis === "origin") {
      var seg0 = tickSegment(0, 0, "x");
      if (seg0) {
        L.polyline(seg0, { color: "#14532d", weight: 2, opacity: 0.85, interactive: false }).addTo(tickLayer);
        L.polyline(tickSegment(0, 0, "y"), { color: "#14532d", weight: 2, opacity: 0.85, interactive: false }).addTo(tickLayer);
      }
      L.marker([ORIGIN.lat, ORIGIN.lng], {
        interactive: false,
        icon: L.divIcon({
          className: "axis-tick origin",
          html: "<span>0</span>",
          iconSize: [24, 20],
          iconAnchor: [12, 10]
        })
      }).addTo(tickLayer);
      return;
    }
    var seg = tickSegment(xBlocks, yBlocks, axis);
    if (seg) {
      L.polyline(seg, {
        color: axis === "x" ? "#15803d" : "#1d4ed8",
        weight: 3,
        opacity: 0.9,
        interactive: false
      }).addTo(tickLayer);
    }
    var n = xBlocks || yBlocks;
    var label = (n > 0 ? "+" : "\u2212") + Math.abs(n);
    var anchor = axis === "x" ? [18, 22] : [4, 9];
    L.marker([ll.lat, ll.lng], {
      interactive: false,
      icon: L.divIcon({
        className: "axis-tick" + (axis === "x" ? " market" : " broad"),
        html: "<span>" + label + "</span>",
        iconSize: [36, 18],
        iconAnchor: anchor
      })
    }).addTo(tickLayer);
  }

  function hoodDisplayName(name) {
    if (!name) return "";
    return String(name).replace(/\s+/g, " ").trim();
  }

  function drawNeighborhoods(force) {
    if (!neighborhoodLayer || !waterLayer) return;
    if (!state.layers.hoods) {
      clearHoodLayers();
      return;
    }
    if (typeof PhillyHoods === "undefined" || !PhillyHoods.getLoaded()) return;
    var z = map ? map.getZoom() : 13;
    var zBucket = z >= 14 ? "14" : z >= 13 ? "13" : "12";
    document.body.classList.remove("hood-zoom-12", "hood-zoom-13", "hood-zoom-14");
    document.body.classList.add("hood-zoom-" + zBucket);
    var styleKey = "hoods-" + zBucket;
    if (!force && hoodGeoLayer && hoodGeoLayer.__styleKey === styleKey) return;
    var geo = PhillyHoods.getLoaded();
    clearHoodLayers();
    try {
      waterLayer.clearLayers();
      L.geoJSON(PhillyHoods.WATER_FEATURES, {
        interactive: false,
        style: {
          color: "rgba(255,255,255,0.7)",
          weight: 1.5,
          fillColor: PhillyHoods.HOOD_FILL.water,
          fillOpacity: 1
        }
      }).addTo(waterLayer);

      var ranked = geo.features.slice().sort(function (a, b) {
        return hoodLabelRank(b) - hoodLabelRank(a);
      });
      var labelLimit = z >= 14 ? ranked.length : z >= 13 ? 55 : 36;
      var labelNames = {};
      ranked.slice(0, labelLimit).forEach(function (f) {
        var n = f.properties && f.properties.name;
        if (n) labelNames[n] = true;
      });

      hoodGeoLayer = L.geoJSON(geo, {
        interactive: false,
        pane: "hoodPane",
        style: function (feat) {
          var name = feat.properties && feat.properties.name;
          var selected = !!(state.hoodPicker && state.hoodPicker.pending &&
            state.hoodPicker.pending.kind === "hood" &&
            state.hoodPicker.pending.label === hoodDisplayName(name));
          return {
            pane: "hoodPane",
            color: selected ? "#14532d" : "rgba(255,255,255,0.95)",
            weight: selected ? 3.5 : 1.8,
            fillColor: selected ? "#f59e0b" : PhillyHoods.fillForName(name, "other"),
            fillOpacity: selected ? 0.95 : 0.9
          };
        },
        onEachFeature: function (feat, layer) {
          var name = feat.properties && feat.properties.name;
          if (!name || !labelNames[name]) return;
          layer.bindTooltip(hoodDisplayName(name), {
            permanent: true,
            direction: "center",
            className: "poster-hood-tip",
            opacity: 1,
            interactive: false
          });
        }
      }).addTo(neighborhoodLayer);
      hoodGeoLayer.__styleKey = styleKey;
    } catch (err) {
      console.warn("City Axes: neighborhood layer skipped", err);
    }
  }

  function endpointMarker(point, fill) {
    return L.circleMarker([point.lat, point.lng], {
      radius: 9,
      color: "#ffffff",
      weight: 3,
      fillColor: fill,
      fillOpacity: 1,
      interactive: false
    });
  }

  function renderMapOverlay(fit) {
    if (isSearchView()) renderSearchMap(fit);
    else renderRoute(fit);
  }

  function renderSearchMap(fit) {
    if (!routeLayer) return;
    routeLayer.clearLayers();
    if (state.searchPoint) {
      endpointMarker(state.searchPoint, "#1d4ed8").addTo(routeLayer);
    }
    if (fit) frameSearchPoint();
  }

  function frameSearchPoint() {
    if (!map || !state.searchPoint) return;
    var key = "search:" + state.searchPoint.lat.toFixed(5) + "," + state.searchPoint.lng.toFixed(5);
    if (key === framedKey) return;
    framedKey = key;
    var z = Math.min(Math.max(map.getZoom(), 13), 14);
    var projected = map.project([state.searchPoint.lat, state.searchPoint.lng], z);
    projected.y += 12;
    map.setView(map.unproject(projected, z), z, { animate: true });
  }

  function renderRoute(fit) {
    if (!routeLayer) return;
    routeLayer.clearLayers();
    if (state.start) endpointMarker(state.start, "#1d4ed8").addTo(routeLayer);
    if (state.end) endpointMarker(state.end, "#c2410c").addTo(routeLayer);
    if (state.start && state.end) {
      var corner = cornerOf(state.start, state.end);
      var A = [state.start.lat, state.start.lng];
      var C = [corner.lat, corner.lng];
      var B = [state.end.lat, state.end.lng];
      L.polyline([A, C], { color: "#ffffff", weight: 10, opacity: 0.95, interactive: false }).addTo(routeLayer);
      L.polyline([C, B], { color: "#ffffff", weight: 10, opacity: 0.95, interactive: false }).addTo(routeLayer);
      L.polyline([A, C], { color: "#c2410c", weight: 5, opacity: 1, interactive: false }).addTo(routeLayer);
      L.polyline([C, B], { color: "#c2410c", weight: 5, opacity: 1, interactive: false }).addTo(routeLayer);
      L.circleMarker(C, {
        radius: 5,
        color: "#ffffff",
        weight: 2,
        fillColor: "#14241b",
        fillOpacity: 1,
        interactive: false
      }).addTo(routeLayer);
    }
    if (fit) frameRoute();
  }

  function frameRoute() {
    if (!map) return;
    var pts = [];
    if (state.start) pts.push([state.start.lat, state.start.lng]);
    if (state.end) pts.push([state.end.lat, state.end.lng]);
    if (state.start && state.end) {
      var corner = cornerOf(state.start, state.end);
      pts.push([corner.lat, corner.lng]);
    }
    var key = pts.map(function (p) { return p[0].toFixed(5) + "," + p[1].toFixed(5); }).join("|") + (state.xFirst ? ":x" : ":y");
    if (key === framedKey) return;
    framedKey = key;
    var pad = mapPadding();
    if (pts.length >= 2) {
      map.fitBounds(L.latLngBounds(pts), {
        paddingTopLeft: pad.paddingTopLeft,
        paddingBottomRight: pad.paddingBottomRight,
        maxZoom: 14,
        animate: true
      });
    } else if (pts.length === 1) {
      var z = Math.min(Math.max(map.getZoom(), 12), 13);
      var projected = map.project(pts[0], z);
      projected.y += 12;
      map.setView(map.unproject(projected, z), z, { animate: true });
    }
  }

  function drawPinGroup(source) {
    var group = pinGroups[source];
    if (!group) return;
    group.clearLayers();
    if (!state.layers[source === "landmark" ? "landmarks" : source === "cafe" ? "cafes" : "dates"]) return;
    catalog.forEach(function (p) {
      if (p.source !== source) return;
      var pinOpts = {
        fillColor: SOURCE_COLOR[source],
        radius: source === "landmark" ? 9 : 8,
        onClick: function () {
          ignoreMapClickUntil = Date.now() + 450;
          setMapTarget(pointFromPlace(p));
        }
      };
      if (source === "landmark") {
        if (!state.layers.hoods && map && map.getZoom() >= (PhillyWalkMap.labelZoom || 15)) {
          pinOpts.label = p.neighborhood || p.name;
          pinOpts.labelClass = "city-axes-landmark-label";
        }
      } else if (map && map.getZoom() >= (PhillyWalkMap.labelZoom || 15)) {
        pinOpts.label = p.name;
      }
      var marker = PhillyWalkMap.addCirclePin([p.lat, p.lng], pinOpts);
      if (marker) marker.addTo(group);
    });
  }

  function renderPins() {
    drawPinGroup("landmark");
    drawPinGroup("cafe");
    drawPinGroup("date");
  }

  function rankPlace(p, q) {
    var name = p.name.toLowerCase();
    if (name.indexOf(q) === 0) return 0;
    if (name.indexOf(q) !== -1) return 1;
    return 2;
  }

  function renderResults() {
    var q = state.query.trim().toLowerCase();
    if (!q) {
      resultsEl.hidden = true;
      resultsEl.innerHTML = "";
      return;
    }
    var hits = catalog.filter(function (p) { return p.hay.indexOf(q) !== -1; });
    hits.sort(function (a, b) {
      var d = rankPlace(a, q) - rankPlace(b, q);
      if (d) return d;
      return a.name.localeCompare(b.name);
    });
    hits = hits.slice(0, 8);
    if (!hits.length) {
      resultsEl.hidden = false;
      resultsEl.innerHTML = '<p class="result-meta" style="padding:10px 12px;margin:0">No matches in this region.</p>';
      return;
    }
    resultsEl.hidden = false;
    resultsEl.innerHTML = hits.map(function (p) {
      var meta = SOURCE_LABEL[p.source] + (p.neighborhood ? " \u00b7 " + p.neighborhood : "");
      return '<button type="button" class="result" data-id="' + esc(p.id) + '">' +
        '<span class="result-name">' + esc(p.name) + "</span>" +
        '<span class="result-meta">' + esc(meta) + "</span></button>";
    }).join("");
  }

  function addPlace(raw, source) {
    if (!raw || typeof raw.lat !== "number" || typeof raw.lng !== "number") return;
    if (!inRegion(raw.lat, raw.lng)) return;
    var id = raw.id ? (source + ":" + raw.id) : (source + ":" + catalog.length + ":" + raw.name);
    if (byId[id]) return;
    var place = {
      id: id,
      name: String(raw.name || "Place"),
      neighborhood: raw.neighborhood ? String(raw.neighborhood) : "",
      address: raw.address ? String(raw.address) : "",
      lat: raw.lat,
      lng: raw.lng,
      source: source
    };
    place.hay = (place.name + " " + place.neighborhood + " " + place.address).toLowerCase();
    catalog.push(place);
    byId[id] = place;
  }

  function loadCatalog() {
    LANDMARKS.forEach(function (p) { addPlace(p, "landmark"); });
    applySaved();
    state.step = guideStepForState();
    state.mode = state.step === "result" ? "end" : state.step;
    renderPins();
    renderSheet();
    renderMapOverlay(!!(state.start || state.end || state.searchPoint));

    var hint = document.getElementById("loadHint");
    var cafesP = fetch("../coffee-map/places.json").then(function (r) { return r.ok ? r.json() : []; });
    var datesP = fetch("../philly-dates/places.json").then(function (r) { return r.ok ? r.json() : []; });
    Promise.all([cafesP, datesP]).then(function (pair) {
      (pair[0] || []).forEach(function (p) { addPlace(p, "cafe"); });
      (pair[1] || []).forEach(function (p, i) {
        addPlace({
          id: p.name ? (p.name + "-" + i) : String(i),
          name: p.name,
          neighborhood: p.neighborhood,
          address: p.address,
          lat: p.lat,
          lng: p.lng
        }, "date");
      });
      applySaved();
      renderPins();
      renderSheet();
      renderMapOverlay(!!(state.start || state.end || state.searchPoint));
      var cafeN = catalog.filter(function (p) { return p.source === "cafe"; }).length;
      var dateN = catalog.filter(function (p) { return p.source === "date"; }).length;
      hint.textContent = cafeN + " cafes and " + dateN + " dates from the other maps, plus landmarks. Turn a layer on to see its pins.";
    }).catch(function () {
      hint.textContent = "Landmarks are ready. Cafes and dates did not load.";
    });
  }

  function locateHere() {
    if (state.locating) return;
    if (typeof PhillyWalkMap === "undefined" || !PhillyWalkMap.locateOnce) {
      toast("Location is not available on this device.");
      return;
    }
    state.locating = true;
    hereBtn.disabled = true;
    hereBtnLabel.textContent = "Finding you\u2026";
    PhillyWalkMap.locateOnce(function (fix) {
      state.locating = false;
      hereBtn.disabled = false;
      hereBtnLabel.textContent = "Where am I";
      if (!inRegion(fix.lat, fix.lng)) {
        toast("You are outside this Philadelphia region.");
        return;
      }
      var herePt = { kind: "here", lat: fix.lat, lng: fix.lng, label: "Where I am" };
      if (isSearchView()) setSearchPoint(herePt);
      else setSlot(state.step === "end" ? "end" : "start", herePt);
    }, function (err) {
      state.locating = false;
      hereBtn.disabled = false;
      hereBtnLabel.textContent = "Where am I";
      toast(PhillyWalkMap.locateErrorMessage ? PhillyWalkMap.locateErrorMessage(err) : "Could not get location");
    });
  }

  function buildMap() {
    map = L.map("map", {
      zoomControl: true,
      maxZoom: 19,
      minZoom: PhillyWalkMap.minZoom,
      maxBounds: PhillyWalkMap.panLatLngBounds(),
      maxBoundsViscosity: PhillyWalkMap.maxBoundsViscosity
    });
    map.createPane("vectorBasemapPane");
    map.getPane("vectorBasemapPane").style.zIndex = 250;
    map.createPane("hoodPane");
    map.getPane("hoodPane").style.zIndex = 390;
    attachTileLayer(0);
    map.setView(
      [PhillyWalkMap.center.lat, PhillyWalkMap.center.lng],
      PhillyWalkMap.defaultZoom,
      { animate: false }
    );
    PhillyWalkMap.applyLimits(map);
    PhillyWalkMap.ensurePinPane(map);
    PhillyWalkMap.bindZoomLabels(map);
    basemapLayer = L.layerGroup().addTo(map);
    waterLayer = L.layerGroup().addTo(map);
    neighborhoodLayer = L.layerGroup().addTo(map);
    axisLayer = L.layerGroup().addTo(map);
    tickLayer = L.layerGroup().addTo(map);
    routeLayer = L.layerGroup().addTo(map);
    pickerLayer = L.layerGroup().addTo(map);
    drawVectorBasemap(true);
    drawAxes();
    applyHoodLayer();
    map.on("zoomend", function () {
      drawTicks();
      drawNeighborhoods(true);
      if (state.layers.landmarks) drawPinGroup("landmark");
    });
    map.whenReady(function () {
      scheduleMapRefresh();
    });
    if (map.zoomControl && map.zoomControl.setPosition) {
      map.zoomControl.setPosition("topright");
    }
    pinGroups.landmark = L.layerGroup().addTo(map);
    pinGroups.cafe = L.layerGroup().addTo(map);
    pinGroups.date = L.layerGroup().addTo(map);
    map.on("click", function (e) {
      if (Date.now() < ignoreMapClickUntil) return;
      if (state.hoodPicker) { hoodPickerMapTap(e.latlng); return; }
      setMapTarget({
        kind: "pin",
        lat: e.latlng.lat,
        lng: e.latlng.lng,
        label: "Dropped pin"
      });
    });
  }

  function bindUi() {
    document.getElementById("guideSearch").addEventListener("click", function () { setPicker("search"); });
    document.getElementById("guideHoods").addEventListener("click", function () { openHoodPicker(); });
    document.getElementById("guidePin").addEventListener("click", function () { setPicker("pin"); });
    document.getElementById("guideHere").addEventListener("click", locateHere);
    document.getElementById("guideCityHall").addEventListener("click", function () {
      setSlot(state.step === "end" ? "end" : "start", { kind: "place", id: "landmark:city-hall", lat: ORIGIN.lat, lng: ORIGIN.lng, label: "City Hall" });
    });
    document.getElementById("guideBack").addEventListener("click", function () {
      state.step = state.step === "result" ? "end" : "start";
      state.mode = state.step; state.picker = null; renderSheet();
    });
    document.getElementById("guideStart").addEventListener("click", function () { setMode("start"); });
    document.getElementById("guideEnd").addEventListener("click", function () { setMode("end"); });
    document.getElementById("hoodGrid").addEventListener("click", function (e) {
      var btn = e.target.closest ? e.target.closest("[data-hood-name]") : null;
      if (!btn) return;
      var name = btn.getAttribute("data-hood-name");
      setHoodPending({ kind: "hood", lat: Number(btn.getAttribute("data-lat")), lng: Number(btn.getAttribute("data-lng")), label: name, neighborhood: name });
    });
    document.getElementById("hoodPickerClose").addEventListener("click", function () { closeHoodPicker(false); });
    document.getElementById("hoodUse").addEventListener("click", confirmHoodPending);
    document.getElementById("hoodViewMap").addEventListener("click", function () {
      if (!state.hoodPicker) return;
      state.hoodPicker.view = "map"; renderHoodPicker();
      setTimeout(function () { if (map) map.invalidateSize(); }, 40);
    });
    document.getElementById("hoodViewList").addEventListener("click", function () {
      if (!state.hoodPicker) return;
      state.hoodPicker.view = "list"; renderHoodPicker();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && state.hoodPicker) closeHoodPicker(false);
    });
    document.getElementById("modeStart").addEventListener("click", function () { setMode("start"); });
    document.getElementById("modeEnd").addEventListener("click", function () { setMode("end"); });
    document.getElementById("startBody").addEventListener("click", function () { setMode("start"); });
    document.getElementById("endBody").addEventListener("click", function () { setMode("end"); });
    document.getElementById("startClear").addEventListener("click", function () { clearSlot("start"); });
    document.getElementById("endClear").addEventListener("click", function () { clearSlot("end"); });
    document.getElementById("swapBtn").addEventListener("click", swapSlots);
    document.getElementById("clearAllBtn").addEventListener("click", clearAll);
    document.getElementById("sheetToggle").addEventListener("click", cycleSheetToggle);
    var sheetReveal = document.getElementById("sheetReveal");
    if (sheetReveal) {
      sheetReveal.addEventListener("click", function () { setSheetLevel("compact"); });
    }
    bindSheetDrag();
    document.getElementById("orderX").addEventListener("click", function () {
      state.xFirst = true;
      framedKey = "";
      save();
      renderSheet();
      renderMapOverlay(true);
    });
    document.getElementById("orderY").addEventListener("click", function () {
      state.xFirst = false;
      framedKey = "";
      save();
      renderSheet();
      renderMapOverlay(true);
    });
    hereBtn.addEventListener("click", locateHere);
    searchInput.addEventListener("input", function () {
      state.query = searchInput.value;
      renderResults();
    });
    searchInput.addEventListener("keydown", function (e) {
      if (e.key !== "Enter") return;
      var first = resultsEl.querySelector(".result");
      if (!first) return;
      e.preventDefault();
      first.click();
    });
    resultsEl.addEventListener("click", function (e) {
      var btn = e.target.closest ? e.target.closest(".result") : null;
      if (!btn) return;
      var place = byId[btn.getAttribute("data-id")];
      if (!place) return;
      searchInput.value = "";
      state.query = "";
      renderResults();
      searchInput.blur();
      setMapTarget(pointFromPlace(place));
    });
    document.getElementById("layerHoods").addEventListener("click", toggleHoodsLayer);
    var layerHoodsMap = document.getElementById("layerHoodsMap");
    if (layerHoodsMap) layerHoodsMap.addEventListener("click", toggleHoodsLayer);
    document.getElementById("viewDirections").addEventListener("click", function () { setAppView("directions"); });
    document.getElementById("viewSearch").addEventListener("click", function () { setAppView("search"); });
    document.getElementById("clearSearchBtn").addEventListener("click", clearSearchPoint);
    document.getElementById("searchSpotClear").addEventListener("click", clearSearchPoint);
    document.getElementById("layerLandmarks").addEventListener("click", function () { toggleLayer("landmarks"); });
    document.getElementById("layerCafes").addEventListener("click", function () { toggleLayer("cafes"); });
    document.getElementById("layerDates").addEventListener("click", function () { toggleLayer("dates"); });
    if (typeof ResizeObserver !== "undefined") {
      var observer = new ResizeObserver(function () {
        syncSheetHeight();
        if (map) map.invalidateSize();
      });
      observer.observe(sheet);
      var wrap = document.querySelector(".map-wrap");
      if (wrap) observer.observe(wrap);
    }
    window.addEventListener("resize", syncSheetHeight);
  }

  function toggleLayer(key) {
    state.layers[key] = !state.layers[key];
    save();
    renderSheet();
    var source = key === "landmarks" ? "landmark" : key === "cafes" ? "cafe" : "date";
    drawPinGroup(source);
  }


  /* v14: dock shell Export + version into the top line so bars never cover content. */
  function dockChrome() {
    var exportSlot = document.getElementById("exportSlot");
    var versionSlot = document.getElementById("versionSlot");
    function move() {
      var bar = document.querySelector(".apps-quick-export-bar");
      if (bar && exportSlot && bar.parentNode !== exportSlot) exportSlot.appendChild(bar);
      var btn = document.getElementById("appsQuickExport");
      if (btn && btn.textContent.length > 14) {
        var m = btn.textContent.match(/(\d+) days?/);
        btn.title = btn.textContent;
        btn.textContent = "Export" + (m ? " \u00b7" + m[1] + "d" : "");
      }
      var footer = document.querySelector(".app-version-footer");
      if (footer && versionSlot && footer.parentNode !== versionSlot) {
        versionSlot.textContent = "";
        versionSlot.appendChild(footer);
      }
      document.body.style.paddingBottom = "0px";
      var main = document.querySelector("main");
      if (main) main.style.paddingBottom = "0px";
    }
    move();
    if (typeof MutationObserver !== "undefined") {
      new MutationObserver(move).observe(document.body, { childList: true, subtree: false });
      setInterval(move, 1500);
    }
  }

  function boot() {
    dockChrome();
    savedRaw = readSaved();
    if (savedRaw) {
      if (typeof savedRaw.xFirst === "boolean") state.xFirst = savedRaw.xFirst;
      if (savedRaw.layers && typeof savedRaw.layers === "object") {
        state.layers.landmarks = savedRaw.layers.landmarks !== false;
        state.layers.cafes = !!savedRaw.layers.cafes;
        state.layers.dates = !!savedRaw.layers.dates;
      }
      if (savedRaw.mapStyle === "poster") state.layers.hoods = true;
      if (savedRaw.layers && typeof savedRaw.layers.hoods === "boolean") {
        state.layers.hoods = savedRaw.layers.hoods;
      }
      if (savedRaw.sheet === "full" || savedRaw.sheet === "hidden" || savedRaw.sheet === "compact") {
        state.sheet = savedRaw.sheet;
      }
      if (savedRaw.appView === "search" || savedRaw.appView === "directions") {
        state.appView = savedRaw.appView;
      }
    }
    applySheetClasses();
    applyAppViewUi();
    if (typeof L === "undefined" || typeof PhillyWalkMap === "undefined") {
      toast("The map could not load. Check your connection and reopen.");
      return;
    }
    buildMap();
    bindUi();
    loadCatalog();
    renderSheet();
    syncSheetHeight();
    renderMapOverlay(false);
    scheduleMapRefresh();
    window.addEventListener("load", scheduleMapRefresh);
    window.addEventListener("orientationchange", function () {
      setTimeout(scheduleMapRefresh, 200);
    });
    window.addEventListener("pageshow", function (ev) {
      if (ev.persisted) scheduleMapRefresh();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
