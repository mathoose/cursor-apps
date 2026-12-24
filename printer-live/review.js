/* Printer Live Review (v48): Instagram print-idea card slider.
   Pure core (filter/decide/rank/queue-job/export) is exported for node tests;
   browser UI below it. Decisions persist in localStorage and round-trip
   through the unified apps backup (apps-backup.js printer-live slice)
   plus this tab's own Export/Import. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PrinterReview = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var KEY = "printer-live-review-v1";
  var FILTERS = ["all", "free", "paid", "unknown", "want", "later"];
  function empty() { return { decisions: {}, rank: [], filter: "all", cursor: 0, order: [], seen: {} }; }
  function normalize(s) {
    var out = empty();
    if (!s || typeof s !== "object" || Array.isArray(s)) return out;
    if (s.decisions && typeof s.decisions === "object" && !Array.isArray(s.decisions)) {
      Object.keys(s.decisions).forEach(function (id) {
        var d = s.decisions[id];
        if (!d || typeof d !== "object") return;
        var flags = {};
        ["want","skip","queued","later"].forEach(function(k){ if(d.flags && d.flags[k]) flags[k]=1; });
        if(["want","skip","queued","later"].indexOf(d.status)>=0) flags[d.status]=1;
        out.decisions[id] = {
          status: ["want", "skip", "queued", "later"].indexOf(d.status) >= 0 ? d.status : (Object.keys(flags)[0]||""),
          flags: flags,
          tags: Array.isArray(d.tags) ? d.tags.map(String).filter(function(t,i,a){return t&&a.indexOf(t)===i;}) : [],
          note: String(d.note || ""), tag: String(d.tag || ""), printer: ["p1p", "u1", "any"].indexOf(d.printer) >= 0 ? d.printer : "",
          online: !!d.online, at: String(d.at || "")
        };
      });
    }
    if (Array.isArray(s.rank)) s.rank.forEach(function (id) {
      id = String(id);
      if (out.rank.indexOf(id) < 0 && out.decisions[id] &&
          hasFlag(out.decisions[id],"want") || hasFlag(out.decisions[id],"queued")) out.rank.push(id);
    });
    /* Any want/queued missing from rank joins the end, in decision order. */
    Object.keys(out.decisions).forEach(function (id) {
      if ((hasFlag(out.decisions[id],"want") || hasFlag(out.decisions[id],"queued")) && out.rank.indexOf(id) < 0) out.rank.push(id);
    });
    if (Array.isArray(s.order)) s.order.forEach(function (id) { id = String(id); if (out.order.indexOf(id) < 0) out.order.push(id); });
    if (s.seen && typeof s.seen === "object" && !Array.isArray(s.seen))
      Object.keys(s.seen).forEach(function (id) { if (s.seen[id]) out.seen[String(id)] = 1; });
    if (FILTERS.indexOf(s.filter) >= 0) out.filter = s.filter;
    out.cursor = Math.max(0, parseInt(s.cursor, 10) || 0);
    return out;
  }
  function hasFlag(d,k){ return !!(d && ((d.flags&&d.flags[k]) || d.status===k)); }
  var TAG_CATEGORIES = ["Baby","Toddler/child","Gags","Organization","Tools","Kitchen","Toys & games","Decor & art","Gifts","Wearables","Garden","Seasonal"];
  function autoTags(item){
    var t=((item&&item.title||"")+" "+(item&&item.caption||"")+" "+(item&&item.category||"")).toLowerCase(), out=[];
    function add(x){ if(out.indexOf(x)<0) out.push(x); }
    if(/baby|infant|newborn|diaper|pacifier|stroller|crib/.test(t)) add("Baby");
    if(/toddler|child|kid|patrick|play food|toy food|children/.test(t)) add("Toddler/child");
    if(/gag|prank|funny|joke|meme|fart|poop|toilet/.test(t)) add("Gags");
    if(/organiz|storage|holder|box|drawer|rack|shelf|clip|dispenser|stand|mount/.test(t)) add("Organization");
    if(/tool|wrench|screwdriver|workshop|printer upgrade|calibrat|jig/.test(t)) add("Tools");
    if(/kitchen|food|drink|coffee|cooking|fridge/.test(t)) add("Kitchen");
    if(/toy|game|fidget|puzzle|board game/.test(t)) add("Toys & games");
    if(/decor|art|figure|statue|lamp|vase|wall/.test(t)) add("Decor & art");
    if(/gift|present|christmas|holiday|birthday/.test(t)) add("Gifts");
    if(/wearable|cosplay|costume|mask|glasses|hat/.test(t)) add("Wearables");
    if(/plant|garden|outdoor/.test(t)) add("Garden");
    if(/seasonal|christmas|halloween|easter|valentine/.test(t)) add("Seasonal");
    if(!out.length) add("Organization");
    return out;
  }
  function toggleTag(state,id,tag){
    id=String(id); var prev=state.decisions[id]||{status:"",flags:{},tags:[],note:"",tag:"",printer:"",online:false,at:""};
    prev.tags=Array.isArray(prev.tags)?prev.tags.slice():autoTags({title:""});
    var i=prev.tags.indexOf(tag); if(i>=0) prev.tags.splice(i,1); else prev.tags.push(tag);
    state.decisions[id]=prev; return state;
  }
  function isReviewed(state, id) {
    var d = state.decisions[String(id)];
    return !!(d && (d.status || (d.flags&&Object.keys(d.flags).length)));
  }
  function reviewedCount(state, items) {
    return (items || []).filter(function (x) { return isReviewed(state, x.id); }).length;
  }
  /* Reviewed cards never reappear in all/free/paid/unknown; the Want filter
     is the one place wants/queued come back (for notes + ranking). */
  function visible(items, state, filter) {
    var f = filter || state.filter;
    var pos = {}; (state.order || []).forEach(function (id, i) { pos[String(id)] = i; });
    return (items || []).slice().sort(function (a, b) {
      var pa = pos[String(a.id)], pb = pos[String(b.id)];
      return (pa == null ? 1e9 : pa) - (pb == null ? 1e9 : pb);
    }).filter(function (x) {
      var d = state.decisions[String(x.id)];
      if (f === "want") return hasFlag(d,"want")||hasFlag(d,"queued");
      if (f === "later") return hasFlag(d,"later");
      if (d && (d.status||(d.flags&&Object.keys(d.flags).length))) return false;
      if (f === "free") return x.paidFree === "FREE";
      if (f === "paid") return x.paidFree === "PAID";
      if (f === "unknown") return x.paidFree !== "FREE" && x.paidFree !== "PAID";
      return true;
    });
  }
  function decide(state, id, status, printer, online, nowIso) {
    id = String(id);
    var prev = state.decisions[id] || {};
    var flags={}; ["want","skip","queued","later"].forEach(function(k){ if(hasFlag(prev,k)) flags[k]=1; });
    if(status) flags[status]=1; else flags={}; if(status==="skip"){delete flags.want;delete flags.queued;delete flags.later;} else if(status){delete flags.skip;}
    state.decisions[id] = {
      status: status || Object.keys(flags)[0] || "", flags: flags, tags: prev.tags||[],
      note: prev.note || "", tag: prev.tag || "",
      printer: printer || prev.printer || "", online: online!=null?!!online:!!prev.online,
      at: nowIso || new Date().toISOString()
    };
    if ((flags.want||flags.queued) && state.rank.indexOf(id) < 0) state.rank.push(id);
    if (!flags.want && !flags.queued) state.rank = state.rank.filter(function (x) { return x !== id; });
    return state;
  }
  function setNote(state, id, note) {
    id = String(id);
    var prev = state.decisions[id] || { status: "", flags:{}, tags:[], note: "", tag: "", printer: "", online: false, at: "" };
    prev.note = String(note || "");
    state.decisions[id] = prev;
    return state;
  }
  /* Later = filed for later (e.g. tag "Patrick older"): out of the review
     deck like a decision, browsable/editable under the Later filter. */
  function setTag(state, id, tag) {
    id = String(id);
    var prev = state.decisions[id] || { status: "", flags:{}, tags:[], note: "", tag: "", printer: "", online: false, at: "" };
    prev.tag = String(tag || "");
    state.decisions[id] = prev;
    return state;
  }
  function moveRank(state, id, dir) {
    var i = state.rank.indexOf(String(id)), j = i + (dir < 0 ? -1 : 1);
    if (i < 0 || j < 0 || j >= state.rank.length) return state;
    var t = state.rank[i]; state.rank[i] = state.rank[j]; state.rank[j] = t;
    return state;
  }
  /* Online queue job: same shape ready.js sends queue_add. Title + reel URL
     ride along (file_name = reel URL) so grokbot/Queue tab can open it.
     job_key dedupes repeat taps server-side. */
  function queueJob(item) {
    return {
      plate_id: null, catalog_id: null, project: "Instagram review",
      title: item.title || "Instagram print idea", file_name: item.url || "",
      job_key: "file:" + String(item.url || item.id).toLowerCase()
    };
  }

  function shuffleIds(ids, rand) {
    var a = ids.map(String), r = rand || Math.random;
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  /* Persisted deck: first load shuffles everything; later loads keep the
     saved order and shuffle-append only new ids, so cards never repeat. */
  function ensureOrder(state, items, rand) {
    var ids = (items || []).map(function (x) { return String(x.id); });
    var have = {}; state.order = (state.order || []).filter(function (id) {
      if (ids.indexOf(String(id)) < 0 || have[String(id)]) return false;
      have[String(id)] = 1; return true;
    }).map(String);
    var missing = ids.filter(function (id) { return !have[id]; });
    if (missing.length) state.order = state.order.concat(shuffleIds(missing, rand));
    return state;
  }
  function seenCount(state, items) {
    return (items || []).filter(function (x) { return state.seen[String(x.id)]; }).length;
  }
  function markSeen(state, id) { state.seen[String(id)] = 1; return state; }
  /* Next card never seen before (and not shown this session); null when the
     unseen deck for this filter is exhausted. */
  function nextCandidate(state, items, filter, sessionIds) {
    var shown = {}; (sessionIds || []).forEach(function (id) { shown[String(id)] = 1; });
    var l = visible(items, state, filter);
    for (var i = 0; i < l.length; i++)
      if (!state.seen[String(l[i].id)] && !shown[String(l[i].id)]) return l[i];
    return null;
  }
  /* Shuffle button: reshuffle unreviewed, clear their seen flags so the
     deck starts fresh; reviewed cards stay reviewed and never return. */
  function reshuffle(state, items, rand) {
    ensureOrder(state, items, rand);
    var open = [], done = [];
    state.order.forEach(function (id) { (isReviewed(state, id) ? done : open).push(id); });
    state.order = shuffleIds(open, rand).concat(done);
    open.forEach(function (id) { delete state.seen[id]; });
    return state;
  }
  /* Official Instagram embed: cover photo + inline play, no expiring CDN
     thumbnail needed (saved payload carries none). */
  function embedUrl(item) {
    var m = String((item && item.url) || "").match(/instagram\.com\/(reel|p|tv)\/([A-Za-z0-9_-]+)/);
    if (m) return "https://www.instagram.com/" + m[1] + "/" + m[2] + "/embed/";
    if (item && item.shortcode) return "https://www.instagram.com/reel/" + item.shortcode + "/embed/";
    return "";
  }
  function exportState(state, nowIso) {
    return { app: "printer-live-review", version: 1, exportedAt: nowIso || new Date().toISOString(), state: normalize(state) };
  }
  function importState(payload) {
    if (!payload || typeof payload !== "object") return null;
    if (payload.app === "printer-live-review" && payload.state) return normalize(payload.state);
    if (payload.decisions) return normalize(payload); /* bare state */
    return null;
  }
  return { KEY: KEY, FILTERS: FILTERS, empty: empty, normalize: normalize, isReviewed: isReviewed,
    reviewedCount: reviewedCount, visible: visible, decide: decide, setNote: setNote, setTag: setTag,
    moveRank: moveRank, hasFlag: hasFlag, TAG_CATEGORIES: TAG_CATEGORIES, autoTags: autoTags, toggleTag: toggleTag, queueJob: queueJob, shuffleIds: shuffleIds, ensureOrder: ensureOrder,
    seenCount: seenCount, markSeen: markSeen, nextCandidate: nextCandidate, reshuffle: reshuffle, embedUrl: embedUrl, exportState: exportState, importState: importState };
});

/* ---- Browser UI (skipped under node) ---- */
(function () {
  "use strict";
  if (typeof document === "undefined" || typeof window === "undefined") return;
  var R = window.PrinterReview;
  var SB_URL = "https://ezdurvqypjrnwvnrcjor.supabase.co", SB_ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV6ZHVydnF5cGpybnd2bnJjam9yIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1OTI2MjksImV4cCI6MjExMjE2ODYyOX0.HEJklwnl0R1Ch4Durl98HvCDJF_TTVF14NHlcf0LoBY";
  var items = [], byId = {}, loaded = false, showRank = false, msg = "";
  var history = [], hpos = -1; /* session-only Prev stack; seen persists */
  var state = R.empty();
  try { state = R.normalize(JSON.parse(localStorage.getItem(R.KEY) || "null")); } catch (e) { state = R.empty(); }
  function save() { try { localStorage.setItem(R.KEY, JSON.stringify(state)); } catch (e) {} }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  var ICON = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z" fill="currentColor"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 20s-7-4.5-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.5-9 9-9 9z"/></svg>',
    skip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    printer: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="7" y="5" width="34" height="38" rx="3"/><path d="M14 5v10h20V5M14 32h20M17 38h14"/><rect x="20" y="19" width="8" height="6" fill="currentColor" stroke="none"/></svg>',
    later: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 4h16v16H4z"/><path d="M4 9h16M9 4v5"/></svg>',
    rank: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h10M4 18h13"/></svg>'
  };
  function list() { return R.visible(items, state); }
  function current() {
    if (state.filter === "want" || state.filter === "later") {
      var l = list(); if (!l.length) return null;
      state.cursor = Math.max(0, Math.min(state.cursor, l.length - 1));
      return l[state.cursor];
    }
    if (hpos >= 0 && history[hpos] && byId[history[hpos]]) return byId[history[hpos]];
    var nxt = R.nextCandidate(state, items, state.filter, history);
    if (!nxt) return null;
    history.push(String(nxt.id)); hpos = history.length - 1;
    R.markSeen(state, nxt.id); save();
    return nxt;
  }
  function advanceCard() {
    if (state.filter === "want" || state.filter === "later") { save(); paint(); return; }
    if (hpos < history.length - 1) { hpos++; paint(); return; }
    var nxt = R.nextCandidate(state, items, state.filter, history);
    if (nxt) { history.push(String(nxt.id)); hpos = history.length - 1; R.markSeen(state, nxt.id); }
    else hpos = history.length; /* deck exhausted -> empty state */
    save(); paint();
  }
  function counts() {
    var c = { all: 0, free: 0, paid: 0, unknown: 0, want: 0, later: 0 };
    R.FILTERS.forEach(function (f) { c[f] = R.visible(items, state, f).length; });
    return c;
  }
  function badge(x) {
    var cls = x.paidFree === "FREE" ? "free" : x.paidFree === "PAID" ? "paid" : "unknown";
    var label = x.paidFree === "FREE" ? "FREE" : x.paidFree === "PAID" ? "PAID" : "UNKNOWN price";
    return '<span class="rv-badge ' + cls + '">' + label + "</span>";
  }
  function paint() {
    var host = document.getElementById("review-body");
    if (!host) return;
    try { paintInner(host); } catch (e) {
      host.innerHTML = '<p class="rv-msg">Review failed to draw: ' + esc(e.message) + "</p>";
    }
  }
  function paintInner(host) {
    var total = items.length, done = R.reviewedCount(state, items), c = counts();
    var prog = document.getElementById("review-progress");
    if (prog) prog.textContent = (state.filter === "want" ? c.want + " wanted" : state.filter === "later" ? c.later + " filed for later" : c[state.filter] + " left to review") +
      " · " + done + " reviewed · " + R.seenCount(state, items) + " seen";
    document.querySelectorAll("[data-rv-filter]").forEach(function (b) {
      var f = b.getAttribute("data-rv-filter");
      b.setAttribute("aria-pressed", state.filter === f ? "true" : "false");
      b.textContent = f.charAt(0).toUpperCase() + f.slice(1) + " " + c[f];
    });
    var rankBtn = document.getElementById("rv-rank-toggle");
    if (rankBtn) {
      rankBtn.setAttribute("aria-pressed", showRank ? "true" : "false");
      rankBtn.innerHTML = ICON.rank + "<span>Rank " + state.rank.length + "</span>";
    }
    if (!loaded) { host.innerHTML = '<p class="rv-msg">Loading review cards…</p>'; return; }
    if (showRank) { host.innerHTML = rankHtml() + prevNextHtml(null); return; }
    var x = current();
    if (!x) {
      var left = list().length;
      host.innerHTML = '<div class="rv-empty"><b>' + (state.filter === "want"
        ? "No wants yet — tap Want or Queue on a card."
        : state.filter === "later" ? "Nothing filed for later yet — tap Later on a card (add a tag like \u201cPatrick older\u201d)."
        : left ? "You've seen every card in this filter." : "All caught up in this filter.") + "</b><span>" + done + " / " + total +
        " reviewed · " + R.seenCount(state, items) + " seen. Seen/reviewed cards don't repeat; wants live under Want / Rank.</span>" +
        (left && state.filter !== "want" ? '<button type="button" class="rv-shuffle-btn" data-rv-shuffle>Shuffle &amp; restart deck (' + left + ' left)</button>' : "") +
        "</div>" + prevNextHtml(null);
      return;
    }
    var d = state.decisions[String(x.id)] || {};
    var l = list();
    host.innerHTML =
      '<article class="rv-card">' +
        '<div class="rv-main">' +
          '<p class="rv-eyebrow">' + badge(x) + '<span class="rv-cat">' + esc(x.category || "") + "</span>" +
            '<span class="rv-user">@' + esc(x.username || "?") + "</span>" +
            (d.status ? '<span class="rv-badge st">' + esc(Object.keys(d.flags||{}).concat(d.status).filter(function(v,i,a){return a.indexOf(v)===i;}).join(' + ').toUpperCase() + (d.tag ? " \u00b7 " + d.tag : "") + (d.printer ? " \u00b7 " + d.printer.toUpperCase() : "") + (d.status === "queued" ? (d.online ? " \u00b7 online" : " \u00b7 phone only") : "")) + "</span>" : "") +
            '<a class="rv-open" href="' + esc(x.url) + '" target="_blank" rel="noopener">' + ICON.play + "<span>Reel</span></a>" +
            (x.modelUrl ? '<a class="rv-model" href="' + esc(x.modelUrl) + '" target="_blank" rel="noopener">Model</a>' : "") + "</p>" +
          "<h2>" + esc(x.title || "Untitled print idea") + "</h2>" +
          (x.caption ? '<p class="rv-cap">' + esc(x.caption) + "</p>" : "") +
          (x.evidence ? '<p class="rv-ev">' + esc(x.evidence) + "</p>" : "") +
        "</div>" +
        '<div class="rv-media">' + (R.embedUrl(x)
          ? '<iframe class="rv-embed" src="' + esc(R.embedUrl(x)) + '" title="Instagram reel by @' + esc(x.username || "") +
            '" loading="lazy" allow="encrypted-media; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>' +
            '<span class="rv-media-fallback">Photo/video loads from Instagram \u2014 if blank, tap Open reel</span>'
          : ICON.printer + "<span>No image saved</span><small>Open the reel to see it</small>") + "</div>" +
        '<div class="rv-foot">' +
          '<div class="rv-tags" role="group" aria-label="Tags">' + R.TAG_CATEGORIES.map(function(t){ var sel=(d.tags&&d.tags.length?d.tags:R.autoTags(x)).indexOf(t)>=0; return '<button type="button" class="rv-tagchip" data-rv-tagchip="'+esc(t)+'" aria-pressed="'+sel+'">'+esc(t)+'</button>'; }).join("") + "</div>" +
          '<div class="rv-note-row">' +
            '<label class="rv-note"><span>Note</span><input id="rv-note" type="text" placeholder="Filament, size, who it\'s for\u2026" value="' + esc(d.note || "") + '"></label>' +
            '<label class="rv-note rv-tag"><span>File tag</span><input id="rv-tag" type="text" list="rv-tag-list" placeholder="e.g. Patrick older" value="' + esc(d.tag || "") + '"></label>' +
            '<datalist id="rv-tag-list"><option value="Patrick older"></option><option value="Gift"></option><option value="Holiday"></option><option value="Big print"></option><option value="Needs filament"></option></datalist>' +
          "</div>" +
          '<div class="rv-actions">' +
            '<button type="button" class="rv-want" data-rv-act="want" aria-pressed="'+R.hasFlag(d,"want")+'">' + ICON.heart + "<span>Want</span></button>" +
            '<button type="button" class="rv-later" data-rv-act="later" aria-pressed="'+R.hasFlag(d,"later")+'">' + ICON.later + "<span>Later</span></button>" +
            '<button type="button" class="rv-skip" data-rv-act="skip" aria-pressed="'+R.hasFlag(d,"skip")+'">' + ICON.skip + "<span>Skip</span></button>" +
          "</div>" +
          '<div class="rv-queue" role="group" aria-label="Queue to printer"><span>Queue</span>' +
            ["p1p", "u1", "any"].map(function (p) {
              return '<button type="button" data-rv-queue="' + p + '" aria-pressed="'+(R.hasFlag(d,"queued")&&d.printer===p)+'">' + p.toUpperCase() + "</button>";
            }).join("") + "</div>" +
          (msg ? '<p class="rv-msg" role="status">' + esc(msg) + "</p>" : "") +
        "</div></article>" + prevNextHtml(x);
    var note = document.getElementById("rv-note");
    if (note) note.addEventListener("input", function () { R.setNote(state, x.id, note.value); save(); });
    var tag = document.getElementById("rv-tag");
    if (tag) tag.addEventListener("input", function () { R.setTag(state, x.id, tag.value); save(); });
  }
  function prevNextHtml(x) {
    var l = list(), want = state.filter === "want" || state.filter === "later";
    var canPrev = want ? state.cursor > 0 : hpos > 0;
    var canNext = want ? state.cursor < l.length - 1 : !!x || hpos < history.length;
    var counter;
    if (want) counter = l.length ? (Math.min(state.cursor, l.length - 1) + 1) + " of " + l.length + " left" : "0 left";
    else if (!x) counter = "0 left";
    else {
      var unseenLeft = l.filter(function (y) { return !state.seen[String(y.id)]; }).length;
      var at = Math.max(1, hpos + 1);
      counter = at + " of " + (at + unseenLeft) + " left";
    }
    return '<div class="rv-prevnext">' +
      '<button type="button" class="rv-prev" data-rv-nav="-1"' + (canPrev ? "" : " disabled") + ">‹ Prev</button>" +
      '<span class="rv-counter">' + counter + "</span>" +
      '<button type="button" class="rv-next" data-rv-nav="1"' + (canNext ? "" : " disabled") + ">Next card ›</button></div>";
  }
  function rankHtml() {
    if (!state.rank.length) return '<div class="rv-empty"><b>No favorites to rank yet.</b><span>Want or Queue a card and it lands here.</span></div>';
    return '<section class="rv-rank" aria-label="Ranked favorites"><h2>Rank favorites</h2>' +
      state.rank.map(function (id, i) {
        var x = byId[id]; if (!x) return "";
        var d = state.decisions[id] || {};
        return '<div class="rv-rank-row"><b>' + (i + 1) + '</b><div class="rv-rank-copy"><span>' +
          esc(x.title || "Untitled") + "</span><small>@" + esc(x.username || "?") + " · " +
          esc(d.status || "") + (d.printer ? " · " + esc(d.printer.toUpperCase()) : "") +
          (d.note ? " · " + esc(d.note) : "") + '</small></div>' +
          '<a href="' + esc(x.url) + '" target="_blank" rel="noopener" aria-label="Open reel">' + ICON.play + "</a>" +
          '<button type="button" data-rv-rank-up="' + esc(id) + '"' + (i === 0 ? " disabled" : "") + ' aria-label="Move up">↑</button>' +
          '<button type="button" data-rv-rank-down="' + esc(id) + '"' + (i === state.rank.length - 1 ? " disabled" : "") + ' aria-label="Move down">↓</button></div>';
      }).join("") + "</section>";
  }
  function advance() { advanceCard(); }
  function queue(x, target) {
    msg = "Queueing → " + target.toUpperCase() + "…"; paint();
    var oq = window.PrinterOnlineQueue ? window.PrinterOnlineQueue.client(SB_URL, SB_ANON) : null;
    var done = function (online, text) {
      if(!(state.decisions[String(x.id)]||{}).tags || !(state.decisions[String(x.id)].tags||[]).length) { var dd=state.decisions[String(x.id)]||{}; dd.tags=R.autoTags(x); state.decisions[String(x.id)]=dd; }
      R.decide(state, x.id, "queued", target, online);
      if(target==="any" && !R.hasFlag(state.decisions[String(x.id)],"want")) R.decide(state,x.id,"want","any",online);
      msg = text + " Add Later/tags, then Next card."; save(); paint(); /* selections stay; Next advances */
    };
    if (!oq) { done(false, "Queued on this phone only (" + target.toUpperCase() + ") — online queue unavailable."); return; }
    oq.add([R.queueJob(x)], target).then(function (res) {
      var added = res && res.added ? res.added.length : 0;
      done(true, added ? "In the one Queue online → " + target.toUpperCase() + " (grokbot sees title + reel link)."
                       : "Already in the one Queue → " + target.toUpperCase() + ".");
    }).catch(function () {
      done(false, "Online queue unreachable — queued on this phone only (" + target.toUpperCase() + "). Title + reel link saved in Rank/Export.");
    });
  }
  function onClick(e) {
    if (e.target.closest("[data-rv-shuffle]")) {
      R.reshuffle(state, items); history = []; hpos = -1; showRank = false;
      msg = "Shuffled — fresh deck, reviewed cards stay done."; save(); paint(); return;
    }
    var f = e.target.closest("[data-rv-filter]");
    if (f) { state.filter = f.getAttribute("data-rv-filter"); state.cursor = 0; history = []; hpos = -1; showRank = false; msg = ""; save(); paint(); return; }
    if (e.target.closest("#rv-rank-toggle")) { showRank = !showRank; paint(); return; }
    if (e.target.closest("#rv-export")) { exportJson(); return; }
    if (e.target.closest("#rv-import-btn")) { document.getElementById("rv-import").click(); return; }
    var up = e.target.closest("[data-rv-rank-up]"), dn = e.target.closest("[data-rv-rank-down]");
    if (up) { R.moveRank(state, up.getAttribute("data-rv-rank-up"), -1); save(); paint(); return; }
    if (dn) { R.moveRank(state, dn.getAttribute("data-rv-rank-down"), 1); save(); paint(); return; }
    var nav = e.target.closest("[data-rv-nav]");
    if (nav && !nav.disabled) {
      var dir = parseInt(nav.getAttribute("data-rv-nav"), 10); msg = "";
      if (state.filter === "want" || state.filter === "later") { state.cursor += dir; save(); paint(); }
      else if (dir < 0) { if (hpos > 0) hpos--; paint(); }
      else advanceCard();
      return;
    }
    var x = current(); if (!x) return;
    var tc = e.target.closest("[data-rv-tagchip]");
    if (tc) { if(!(state.decisions[String(x.id)]||{}).tags || !(state.decisions[String(x.id)].tags||[]).length){var dd3=state.decisions[String(x.id)]||{};dd3.tags=R.autoTags(x);state.decisions[String(x.id)]=dd3;} R.toggleTag(state,x.id,tc.getAttribute("data-rv-tagchip")); save(); paint(); return; }
    var q = e.target.closest("[data-rv-queue]");
    if (q) { queue(x, q.getAttribute("data-rv-queue")); return; }
    var act = e.target.closest("[data-rv-act]");
    if (act) {
      var st = act.getAttribute("data-rv-act");
      if (st === "want") { queue(x, "any"); return; } /* Want = into the one Queue (Any) */
      if(!(state.decisions[String(x.id)]||{}).tags || !(state.decisions[String(x.id)].tags||[]).length) { var dd2=state.decisions[String(x.id)]||{}; dd2.tags=R.autoTags(x); state.decisions[String(x.id)]=dd2; }
      R.decide(state, x.id, st, "", null);
      var tg = (state.decisions[String(x.id)] || {}).tag;
      msg = (st === "later" ? "Filed for later" + (tg ? " \u00b7 " + tg : "") + "." : "Skipped.") + " Add more selections, then Next card.";
      save(); paint(); /* selections stay; Next advances */
    }
  }
  function exportJson() {
    var blob = new Blob([JSON.stringify(R.exportState(state), null, 1)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "printer-live-review-export.json";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    msg = "Exported review decisions + notes + rank."; paint();
  }
  function load() {
    if (loaded) { paint(); return; }
    fetch("review-data.json?v=47").then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (data) {
      items = data && Array.isArray(data.items) ? data.items : [];
      byId = {}; items.forEach(function (x) { byId[String(x.id)] = x; });
      R.ensureOrder(state, items); save();
      loaded = true; paint();
    }).catch(function (err) {
      var host = document.getElementById("review-body");
      if (host) host.innerHTML = '<p class="rv-msg">Review data failed to load (' + esc(err.message) +
        '). <button type="button" id="rv-retry">Retry</button></p>';
      var b = document.getElementById("rv-retry");
      if (b) b.addEventListener("click", load);
    });
  }
  document.addEventListener("DOMContentLoaded", function () {
    var panel = document.getElementById("panel-review");
    if (!panel) return;
    panel.addEventListener("click", onClick);
    var imp = document.getElementById("rv-import");
    if (imp) imp.addEventListener("change", function () {
      var file = imp.files && imp.files[0]; if (!file) return;
      file.text().then(function (t) {
        var next = R.importState(JSON.parse(t));
        if (!next) { msg = "Import failed: not a review export."; paint(); return; }
        state = next; state.cursor = 0; history = []; hpos = -1; if (loaded) R.ensureOrder(state, items); save();
        msg = "Imported " + Object.keys(state.decisions).length + " decisions, rank of " + state.rank.length + ".";
        paint();
      }).catch(function () { msg = "Import failed: unreadable file."; paint(); });
      imp.value = "";
    });
    if (!panel.hidden) load();
  });
  window.PrinterReviewTab = { show: load, paint: paint };
})();
