"use strict";
/* NO-CD v2 — urge/did journal, growing sad/happy faces + feeling tags. Data: localStorage no-cd-v1. */
var STORAGE_KEY = "no-cd-v1";
var DEFAULT_FEELINGS = ["Anxious", "Hungry"];
function normalizeTag(s) { return String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, 24).trim(); }
function cleanTags(tags) {
  var seen = {}, out = [];
  (Array.isArray(tags) ? tags : []).forEach(function (t) {
    var tag = normalizeTag(t), k = tag.toLowerCase();
    if (tag && !seen[k]) { seen[k] = 1; out.push(tag); }
  });
  return out;
}
function todayTags(entries, now) {
  var today = dayKey(now || Date.now()), seen = {}, out = [];
  (entries || []).filter(function (e) { return dayKey(e.ts) === today; })
    .sort(function (a, b) { return b.ts - a.ts; })
    .forEach(function (e) { cleanTags(e.tags).forEach(function (tag) {
      var k = tag.toLowerCase(); if (!seen[k]) { seen[k] = 1; out.push(tag); }
    }); });
  return out;
}
function faceScales(v) {
  var x = Math.max(0, Math.min(100, Number(v == null ? 50 : v))) / 100;
  return { sad: 0.7 + (1 - x) * 0.75, happy: 0.7 + x * 0.75 };
}
var COLORS = ["#14705f", "#b34a2e", "#3d5a99", "#b07d10", "#7a4a8c", "#4a7a2e", "#a03a5c", "#555f6e"];

function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function defaultState() {
  var b = { id: uid(), name: "Head picking", color: COLORS[0], archived: false };
  return { v: 1, behaviors: [b], entries: [], selectedBehaviorId: b.id, undo: [] };
}
function sanitize(raw) {
  if (!raw || typeof raw !== "object") return defaultState();
  var s = defaultState();
  if (Array.isArray(raw.behaviors) && raw.behaviors.length) {
    s.behaviors = raw.behaviors.filter(function (b) { return b && b.id && b.name; }).map(function (b, i) {
      return { id: String(b.id), name: String(b.name), color: b.color || COLORS[i % COLORS.length], archived: !!b.archived };
    });
  }
  if (!s.behaviors.length) s = defaultState();
  s.entries = Array.isArray(raw.entries) ? raw.entries.filter(function (e) { return e && e.id && e.ts; }).map(function (e) {
    return { id: String(e.id), behaviorId: String(e.behaviorId || s.behaviors[0].id),
      kind: e.kind === "did" ? "did" : "wanted", ts: Number(e.ts),
      feeling: (e.feeling == null ? null : Math.max(0, Math.min(100, Number(e.feeling)))),
      note: String(e.note || ""), tags: cleanTags(e.tags) };
  }) : [];
  s.selectedBehaviorId = s.behaviors.some(function (b) { return b.id === raw.selectedBehaviorId && !b.archived; })
    ? raw.selectedBehaviorId : (s.behaviors.filter(function (b) { return !b.archived; })[0] || s.behaviors[0]).id;
  s.undo = Array.isArray(raw.undo) ? raw.undo.slice(-10) : [];
  return s;
}
function dayKey(ts) { var d = new Date(ts); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
function startOfDay(ts) { var d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); }
function frequencyData(entries, days, now) {
  var out = [], today = startOfDay(now || Date.now());
  for (var i = days - 1; i >= 0; i--) {
    var t = today - i * 86400000, k = dayKey(t);
    out.push({ key: k, ts: t, wanted: 0, did: 0 });
  }
  var byKey = {}; out.forEach(function (d) { byKey[d.key] = d; });
  entries.forEach(function (e) { var d = byKey[dayKey(e.ts)]; if (d) d[e.kind === "did" ? "did" : "wanted"]++; });
  return out;
}
function countsFor(entries, behaviorId, now) {
  var today = startOfDay(now || Date.now()), weekAgo = today - 6 * 86400000;
  var c = { todayWanted: 0, todayDid: 0, weekWanted: 0, weekDid: 0 };
  entries.forEach(function (e) {
    if (behaviorId && e.behaviorId !== behaviorId) return;
    if (e.ts >= weekAgo) c[e.kind === "did" ? "weekDid" : "weekWanted"]++;
    if (e.ts >= today) c[e.kind === "did" ? "todayDid" : "todayWanted"]++;
  });
  return c;
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = { sanitize: sanitize, defaultState: defaultState, frequencyData: frequencyData, countsFor: countsFor, dayKey: dayKey, STORAGE_KEY: STORAGE_KEY, normalizeTag: normalizeTag, cleanTags: cleanTags, todayTags: todayTags, faceScales: faceScales, DEFAULT_FEELINGS: DEFAULT_FEELINGS };
}
if (typeof document === "undefined") { /* node smoke test */ }
else (function () {
  var state;
  try { state = sanitize(JSON.parse(localStorage.getItem(STORAGE_KEY) || "null")); }
  catch (e) { try { localStorage.setItem(STORAGE_KEY + "-recovery", localStorage.getItem(STORAGE_KEY) || ""); } catch (_) {} state = defaultState(); }
  var view = "log", range = 14, filterBehavior = "all", filterKind = "all", filterDay = null, editingId = null, quickId = null;

  function save() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {} }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function behavior(id) { return state.behaviors.find(function (b) { return b.id === id; }) || { name: "(removed)", color: "#888" }; }
  function activeBehaviors() { return state.behaviors.filter(function (b) { return !b.archived; }); }
  function feelingLabel(v) { return v == null ? "" : v < 20 ? "sad" : v < 40 ? "low" : v < 60 ? "okay" : v < 80 ? "good" : "happy"; }
  function fmtTime(ts) { return new Date(ts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); }
  function fmtDay(key) {
    var today = dayKey(Date.now()), yest = dayKey(Date.now() - 86400000);
    if (key === today) return "Today"; if (key === yest) return "Yesterday";
    return new Date(key + "T12:00:00").toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
  }
  var toastTimer = null;
  function toast(msg, undoEntry) {
    var t = $("toast"); t.hidden = false;
    t.innerHTML = "<span>" + esc(msg) + "</span>" + (undoEntry ? '<button type="button" id="toastUndo">Undo</button>' : "");
    if (undoEntry) $("toastUndo").onclick = function () { undoDelete(); t.hidden = true; };
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, 6000);
  }

  function logInstance(kind, btn) {
    var entry = { id: uid(), behaviorId: state.selectedBehaviorId, kind: kind, ts: Date.now(), feeling: 50, note: "", tags: [] };
    state.entries.push(entry); save();
    if (btn) { btn.classList.remove("pulse"); void btn.offsetWidth; btn.classList.add("pulse"); }
    quickId = entry.id; editingId = null;
    renderAll();
    toast((kind === "wanted" ? "Urge logged" : "Logged") + " · " + behavior(entry.behaviorId).name);
    var note = $("quickNote"); if (note) note.focus({ preventScroll: true });
  }
  function deleteEntry(id) {
    var i = state.entries.findIndex(function (e) { return e.id === id; });
    if (i < 0) return;
    var removed = state.entries.splice(i, 1)[0];
    state.undo.push({ entry: removed, index: i }); state.undo = state.undo.slice(-10);
    if (quickId === id) quickId = null; if (editingId === id) editingId = null;
    save(); renderAll(); toast("Deleted", true);
  }
  function undoDelete() {
    var u = state.undo.pop(); if (!u) return;
    state.entries.splice(Math.min(u.index, state.entries.length), 0, u.entry);
    save(); renderAll(); toast("Restored");
  }

  function faceSVG(kind) {
    var mouth = kind === "sad" ? "M8 16.5Q12 13 16 16.5" : "M8 13.5Q12 17.5 16 13.5";
    var fill = kind === "sad" ? "#e8eef8" : "#fdf0d2";
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="' + fill + '" stroke="currentColor" stroke-width="1.8"/>' +
      '<circle cx="8.6" cy="10" r="1.15" fill="currentColor"/><circle cx="15.4" cy="10" r="1.15" fill="currentColor"/>' +
      '<path d="' + mouth + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  }
  function quickTagsFor(entry) {
    var seen = {}, out = [];
    todayTags(state.entries).concat(DEFAULT_FEELINGS).concat(cleanTags(entry.tags)).forEach(function (tag) {
      var k = tag.toLowerCase(); if (!seen[k]) { seen[k] = 1; out.push(tag); }
    });
    return out;
  }
  function detailHTML(entry, prefix) {
    var v = entry.feeling == null ? 50 : entry.feeling, sc = faceScales(v);
    var mine = {}; cleanTags(entry.tags).forEach(function (t) { mine[t.toLowerCase()] = 1; });
    var tagRow = '<div class="feel-tags" aria-label="Feelings"><span class="feel-tags-label">Feelings</span>' +
      quickTagsFor(entry).map(function (tag) {
        return '<button type="button" class="feel-tag" data-feel-tag="' + esc(tag) + '" data-prefix="' + prefix +
          '" aria-pressed="' + !!mine[tag.toLowerCase()] + '">' + esc(tag) + "</button>";
      }).join("") +
      '<button type="button" class="feel-tag add-feel-tag" id="' + prefix + 'AddFeelBtn" aria-label="Add a feeling">+</button></div>' +
      '<form class="add-feel" id="' + prefix + 'AddFeel" hidden>' +
      '<input type="text" id="' + prefix + 'NewFeel" placeholder="New feeling — anxious, hungry…" maxlength="24" autocomplete="off" aria-label="New feeling" />' +
      '<button type="submit" class="small-btn primary">Add</button></form>';
    return '<div class="detail-head"><strong>' + (entry.kind === "wanted" ? "Wanted to" : "Did it") + " · " +
      esc(behavior(entry.behaviorId).name) + " · " + fmtTime(entry.ts) + '</strong>' +
      '<button type="button" class="small-btn" data-close-detail="' + prefix + '">Done</button></div>' + tagRow +
      '<div class="feel-row"><span class="end sad"><span class="face" id="' + prefix + 'SadFace" style="transform:scale(' + sc.sad.toFixed(2) + ')">' + faceSVG("sad") + "</span>Sad</span>" +
      '<input type="range" min="0" max="100" step="1" value="' + v + '" id="' + prefix + 'Feel" aria-label="Feelings, sad to happy" />' +
      '<span class="end happy"><span class="face" id="' + prefix + 'HappyFace" style="transform:scale(' + sc.happy.toFixed(2) + ')">' + faceSVG("happy") + "</span>Happy</span></div>" +
      '<div class="feel-value" id="' + prefix + 'FeelLabel">' + feelingLabel(entry.feeling == null ? 50 : entry.feeling) + " · " + (entry.feeling == null ? 50 : entry.feeling) + "</div>" +
      '<textarea id="' + prefix + 'Note" placeholder="Notes — what was happening, where, what helped…">' + esc(entry.note) + "</textarea>" +
      '<div class="detail-actions"><button type="button" class="small-btn" data-delete="' + entry.id + '">Delete</button></div>';
  }
  function wireDetail(entry, prefix) {
    var feel = $(prefix + "Feel"), note = $(prefix + "Note");
    function paintFaces() {
      var sc = faceScales(entry.feeling == null ? 50 : entry.feeling);
      var sad = $(prefix + "SadFace"), happy = $(prefix + "HappyFace");
      if (sad) sad.style.transform = "scale(" + sc.sad.toFixed(2) + ")";
      if (happy) happy.style.transform = "scale(" + sc.happy.toFixed(2) + ")";
    }
    if (feel) feel.addEventListener("input", function () {
      entry.feeling = Number(feel.value); save(); paintFaces();
      $(prefix + "FeelLabel").textContent = feelingLabel(entry.feeling) + " · " + entry.feeling;
    });
    if (note) note.addEventListener("input", function () { entry.note = note.value; save(); });
    document.querySelectorAll('[data-feel-tag][data-prefix="' + prefix + '"]').forEach(function (btn) {
      btn.onclick = function () {
        var tag = btn.dataset.feelTag, tags = cleanTags(entry.tags);
        var i = tags.findIndex(function (t) { return t.toLowerCase() === tag.toLowerCase(); });
        if (i >= 0) tags.splice(i, 1); else tags.push(tag);
        entry.tags = tags; save();
        btn.setAttribute("aria-pressed", i < 0);
      };
    });
    var addBtn = $(prefix + "AddFeelBtn"), addForm = $(prefix + "AddFeel"), newFeel = $(prefix + "NewFeel");
    if (addBtn && addForm) addBtn.onclick = function () {
      addForm.hidden = !addForm.hidden;
      if (!addForm.hidden && newFeel) newFeel.focus({ preventScroll: true });
    };
    if (addForm) addForm.onsubmit = function (ev) {
      ev.preventDefault();
      var tag = normalizeTag(newFeel && newFeel.value);
      if (!tag) return;
      entry.tags = cleanTags(cleanTags(entry.tags).concat([tag])); save();
      renderAll(); /* new feeling now in today's quick-tap row, selected */
      var n = $(prefix + "Note"); if (n) n.focus({ preventScroll: true });
      toast("Feeling added · " + tag);
    };
  }

  function entryHTML(e) {
    var b = behavior(e.behaviorId);
    return '<button type="button" class="entry" data-entry="' + e.id + '">' +
      '<span class="kind ' + e.kind + '">' + (e.kind === "wanted" ? "WANTED" : "DID IT") + "</span>" +
      '<span><span class="meta"><span style="color:' + b.color + '">■</span> ' + esc(b.name) + " · " + fmtTime(e.ts) + "</span>" +
      (e.note ? '<div class="note">' + esc(e.note) + "</div>" : "") +
      (cleanTags(e.tags).length ? '<span class="entry-tags">' + cleanTags(e.tags).map(function (t) { return "<span>" + esc(t) + "</span>"; }).join("") + "</span>" : "") + "</span>" +
      '<span class="feel">' + (e.feeling == null ? "" : feelingLabel(e.feeling) + " " + e.feeling) + "</span></button>";
  }

  function renderLog() {
    $("behaviorChips").innerHTML = activeBehaviors().map(function (b) {
      return '<button type="button" class="chip" data-behavior="' + b.id + '" aria-pressed="' + (b.id === state.selectedBehaviorId) + '">' +
        '<span class="dot" style="background:' + b.color + '"></span>' + esc(b.name) + "</button>";
    }).join("") || '<span class="empty">No behaviors — add one in settings (gear).</span>';
    $("selectedHint").textContent = behavior(state.selectedBehaviorId).name;
    var quick = state.entries.find(function (e) { return e.id === quickId; });
    $("quickDetail").hidden = !quick;
    if (quick) { $("quickDetail").innerHTML = detailHTML(quick, "quick"); wireDetail(quick, "quick"); }
    var all = countsFor(state.entries, null);
    var ratio = all.weekDid ? (all.weekWanted / all.weekDid).toFixed(1) + " urges per did" :
      (all.weekWanted ? all.weekWanted + " urges, 0 did this week" : "");
    $("ratioHint").textContent = ratio ? "7d: " + ratio : "";
    $("counts").innerHTML = activeBehaviors().map(function (b) {
      var c = countsFor(state.entries, b.id);
      return '<div class="count-row"><span class="count-name"><span class="dot" style="background:' + b.color + '"></span>' + esc(b.name) + "</span>" +
        '<span class="count-nums">today <b>' + c.todayWanted + "W · " + c.todayDid + 'D</b></span>' +
        '<span class="count-nums">7d <b>' + c.weekWanted + "W · " + c.weekDid + "D</b></span></div>";
    }).join("") || '<div class="empty">Nothing to count yet.</div>';
    var today = state.entries.filter(function (e) { return dayKey(e.ts) === dayKey(Date.now()); }).sort(function (a, b) { return b.ts - a.ts; });
    $("todayHint").textContent = today.length ? today.length + " logged" : "";
    $("todayList").innerHTML = today.length ? today.map(entryHTML).join("") :
      '<div class="empty">Nothing logged today. Tap Wanted to or Did it above — one tap, notes optional.</div>';
  }

  function renderJournal() {
    var chips = '<button type="button" class="chip" data-fb="all" aria-pressed="' + (filterBehavior === "all") + '">All behaviors</button>' +
      state.behaviors.map(function (b) {
        return '<button type="button" class="chip" data-fb="' + b.id + '" aria-pressed="' + (filterBehavior === b.id) + '">' +
          '<span class="dot" style="background:' + b.color + '"></span>' + esc(b.name) + (b.archived ? " (archived)" : "") + "</button>";
      }).join("") +
      '<button type="button" class="chip" data-fk="all" aria-pressed="' + (filterKind === "all") + '">Both</button>' +
      '<button type="button" class="chip" data-fk="wanted" aria-pressed="' + (filterKind === "wanted") + '">Wanted</button>' +
      '<button type="button" class="chip" data-fk="did" aria-pressed="' + (filterKind === "did") + '">Did</button>';
    $("journalFilters").innerHTML = chips;
    $("dayFilterBar").innerHTML = filterDay ?
      '<span class="hint">Showing ' + fmtDay(filterDay) + ' only</span> <button type="button" class="small-btn" id="clearDay">Show all days</button>' : "";
    if (filterDay) $("clearDay").onclick = function () { filterDay = null; renderJournal(); };
    var list = state.entries.filter(function (e) {
      return (filterBehavior === "all" || e.behaviorId === filterBehavior) &&
        (filterKind === "all" || e.kind === filterKind) &&
        (!filterDay || dayKey(e.ts) === filterDay);
    }).sort(function (a, b) { return b.ts - a.ts; });
    if (!list.length) { $("journalList").innerHTML = '<div class="empty">No instances here yet.</div>'; return; }
    var html = "", lastDay = null;
    list.forEach(function (e) {
      var k = dayKey(e.ts);
      if (k !== lastDay) {
        var dayEntries = list.filter(function (x) { return dayKey(x.ts) === k; });
        var w = dayEntries.filter(function (x) { return x.kind === "wanted"; }).length;
        html += '<div class="day-head"><span>' + fmtDay(k) + '</span><span class="hint">' + w + " wanted · " + (dayEntries.length - w) + " did</span></div>";
        lastDay = k;
      }
      html += entryHTML(e);
      if (editingId === e.id) html += '<div class="card" id="editCard">' + editHTML(e) + "</div>";
    });
    $("journalList").innerHTML = html;
    var ed = state.entries.find(function (e) { return e.id === editingId; });
    if (ed) wireEdit(ed);
  }
  function editHTML(e) {
    var d = new Date(e.ts), local = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    return '<div class="edit-grid">' +
      '<div class="kind-toggle"><button type="button" class="wanted" data-kind="wanted" aria-pressed="' + (e.kind === "wanted") + '">Wanted to</button>' +
      '<button type="button" class="did" data-kind="did" aria-pressed="' + (e.kind === "did") + '">Did it</button></div>' +
      '<label>Behavior<select id="editBehavior">' + state.behaviors.map(function (b) {
        return '<option value="' + b.id + '"' + (b.id === e.behaviorId ? " selected" : "") + ">" + esc(b.name) + "</option>";
      }).join("") + "</select></label>" +
      '<label>When<input type="datetime-local" id="editWhen" value="' + local + '" /></label>' +
      detailHTML(e, "edit") + "</div>";
  }
  function wireEdit(e) {
    wireDetail(e, "edit");
    document.querySelectorAll("#editCard [data-kind]").forEach(function (btn) {
      btn.onclick = function () { e.kind = btn.dataset.kind; save(); renderAll(); };
    });
    $("editBehavior").onchange = function () { e.behaviorId = this.value; save(); renderAll(); };
    $("editWhen").onchange = function () { var t = new Date(this.value).getTime(); if (t) { e.ts = t; save(); renderAll(); } };
  }

  function renderFrequency() {
    document.querySelectorAll("[data-range]").forEach(function (b) { b.setAttribute("aria-pressed", Number(b.dataset.range) === range); });
    var data = frequencyData(state.entries, range);
    var max = Math.max(1, Math.max.apply(null, data.map(function (d) { return d.wanted + d.did; })));
    var W = 680, H = 220, padL = 26, padB = 26, padT = 14;
    var bw = (W - padL - 8) / data.length, plotH = H - padB - padT;
    var svg = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Instances per day, last ' + range + ' days">';
    for (var g = 0; g <= max; g++) {
      var y = padT + plotH - (g / max) * plotH;
      svg += '<line x1="' + padL + '" x2="' + (W - 4) + '" y1="' + y + '" y2="' + y + '" stroke="#e3d9c2" stroke-width="1"/>' +
        '<text x="' + (padL - 5) + '" y="' + (y + 4) + '" font-size="11" fill="#7a7263" text-anchor="end">' + g + "</text>";
    }
    data.forEach(function (d, i) {
      var x = padL + i * bw, total = d.wanted + d.did;
      var hW = (d.wanted / max) * plotH, hD = (d.did / max) * plotH;
      var base = padT + plotH;
      svg += '<g class="day-bar" data-day="' + d.key + '"><title>' + fmtDay(d.key) + ": " + d.wanted + " wanted, " + d.did + ' did</title>' +
        '<rect x="' + x + '" y="' + padT + '" width="' + bw + '" height="' + plotH + '" fill="transparent"/>' +
        (d.wanted ? '<rect x="' + (x + 1.5) + '" y="' + (base - hW) + '" width="' + Math.max(2, bw - 3) + '" height="' + hW + '" fill="#14705f" rx="2"/>' : "") +
        (d.did ? '<rect x="' + (x + 1.5) + '" y="' + (base - hW - hD) + '" width="' + Math.max(2, bw - 3) + '" height="' + hD + '" fill="#b34a2e" rx="2"/>' : "") +
        (total ? '<text x="' + (x + bw / 2) + '" y="' + (base - hW - hD - 4) + '" font-size="11" font-weight="700" fill="#26221a" text-anchor="middle">' + total + "</text>" : "") +
        ((range === 14 || i % 5 === 0 || i === data.length - 1) ?
          '<text x="' + (x + bw / 2) + '" y="' + (H - 8) + '" font-size="10" fill="#7a7263" text-anchor="middle">' +
          new Date(d.ts).toLocaleDateString([], { month: "numeric", day: "numeric" }) + "</text>" : "") + "</g>";
    });
    svg += "</svg>";
    $("frequencyPlot").innerHTML = svg;
    var tw = data.reduce(function (s, d) { return s + d.wanted; }, 0), td = data.reduce(function (s, d) { return s + d.did; }, 0);
    $("frequencySummary").textContent = "Last " + range + " days: " + tw + " wanted · " + td + " did" +
      (td ? " · " + (tw / td).toFixed(1) + " urges per did" : tw ? " · no dids" : " · nothing logged yet");
  }

  function renderSettings() {
    $("behaviorEditor").innerHTML = state.behaviors.map(function (b) {
      return '<div class="behavior-row"><input type="text" value="' + esc(b.name) + '" data-rename="' + b.id + '" aria-label="Behavior name" />' +
        '<button type="button" class="small-btn" data-archive="' + b.id + '">' + (b.archived ? "Restore" : "Archive") + "</button></div>" +
        '<div class="swatches">' + COLORS.map(function (c) {
          return '<button type="button" class="swatch" style="background:' + c + '" data-color="' + b.id + "|" + c + '" aria-pressed="' + (b.color === c) + '" aria-label="Color ' + c + '"></button>';
        }).join("") + "</div>";
    }).join("");
    $("undoBtn").disabled = !state.undo.length;
  }
  function renderAll() { renderLog(); renderJournal(); renderFrequency(); renderSettings(); }

  document.querySelectorAll(".tabs [data-view]").forEach(function (btn) {
    btn.onclick = function () {
      view = btn.dataset.view;
      document.querySelectorAll(".tabs [data-view]").forEach(function (b) { b.setAttribute("aria-selected", b === btn); });
      ["log", "journal", "frequency"].forEach(function (v) { $("view-" + v).hidden = v !== view; });
      renderAll();
    };
  });
  $("logWanted").onclick = function () { logInstance("wanted", this); };
  $("logDid").onclick = function () { logInstance("did", this); };
  $("settingsBtn").onclick = function () { $("settingsPanel").hidden = !$("settingsPanel").hidden; renderSettings(); };
  $("closeSettings").onclick = function () { $("settingsPanel").hidden = true; };
  document.querySelectorAll("[data-range]").forEach(function (b) {
    b.onclick = function () { range = Number(b.dataset.range); renderFrequency(); };
  });
  document.addEventListener("click", function (ev) {
    var t = ev.target.closest("[data-behavior],[data-entry],[data-fb],[data-fk],[data-delete],[data-close-detail],[data-archive],[data-color],.day-bar");
    if (!t) return;
    if (t.dataset.behavior) { state.selectedBehaviorId = t.dataset.behavior; save(); renderLog(); }
    else if (t.dataset.entry) { editingId = editingId === t.dataset.entry ? null : t.dataset.entry; if (view !== "journal") document.querySelector('[data-view="journal"]').click(); else renderJournal(); }
    else if (t.dataset.fb) { filterBehavior = t.dataset.fb; renderJournal(); }
    else if (t.dataset.fk) { filterKind = t.dataset.fk; renderJournal(); }
    else if (t.dataset.delete) { deleteEntry(t.dataset.delete); }
    else if (t.dataset.closeDetail) { if (t.dataset.closeDetail === "quick") quickId = null; else editingId = null; renderAll(); }
    else if (t.dataset.archive) {
      var b = behavior(t.dataset.archive); b.archived = !b.archived;
      if (b.archived && state.selectedBehaviorId === b.id) { var a = activeBehaviors()[0]; if (a) state.selectedBehaviorId = a.id; }
      save(); renderAll();
    } else if (t.dataset.color) {
      var parts = t.dataset.color.split("|"); behavior(parts[0]).color = parts[1]; save(); renderAll();
    } else if (t.classList.contains("day-bar")) {
      filterDay = t.dataset.day; document.querySelector('[data-view="journal"]').click();
    }
  });
  document.addEventListener("change", function (ev) {
    var id = ev.target.dataset && ev.target.dataset.rename;
    if (id && ev.target.value.trim()) { behavior(id).name = ev.target.value.trim(); save(); renderAll(); }
  });
  $("addBehaviorForm").onsubmit = function (ev) {
    ev.preventDefault();
    var name = $("newBehaviorName").value.trim(); if (!name) return;
    var b = { id: uid(), name: name, color: COLORS[state.behaviors.length % COLORS.length], archived: false };
    state.behaviors.push(b); state.selectedBehaviorId = b.id; $("newBehaviorName").value = "";
    save(); renderAll(); toast("Added " + name);
  };
  $("exportBtn").onclick = function () {
    var blob = new Blob([JSON.stringify({ app: "no-cd", exportedAt: new Date().toISOString(), data: state }, null, 2)], { type: "application/json" });
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = "no-cd-export.json"; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    $("dataMsg").textContent = state.entries.length + " instances, " + state.behaviors.length + " behaviors exported.";
  };
  $("importFile").onchange = function () {
    var f = this.files[0]; if (!f) return;
    f.text().then(function (txt) {
      try {
        var parsed = JSON.parse(txt);
        state = sanitize(parsed.data || parsed); save(); quickId = editingId = null; renderAll();
        $("dataMsg").textContent = "Imported " + state.entries.length + " instances, " + state.behaviors.length + " behaviors.";
        toast("Import done");
      } catch (e) { $("dataMsg").textContent = "Import failed — not a NO-CD export."; }
    });
    this.value = "";
  };
  $("undoBtn").onclick = undoDelete;

  save(); renderAll();
  $("bootFallback").hidden = true; $("app").hidden = false;
})();
