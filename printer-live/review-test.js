/* Printer Live Review tests: node printer-live/review-test.js */
"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const R = require("./review.js");
const data = JSON.parse(fs.readFileSync(path.join(__dirname, "review-data.json"), "utf8"));
const items = data.items;

/* Dataset: 324 print-only, no tricks/tips, price split, no images */
assert.strictEqual(items.length, 324);
assert.strictEqual(data.total, 324);
assert.ok(items.every(x => x.url && x.title && x.username && x.category));
assert.ok(items.every(x => x.image === null));
assert.ok(!JSON.stringify(items).includes("Slicer tricks"));
assert.ok(!JSON.stringify(items).includes("Tips & techniques"));
const by = p => items.filter(x => x.paidFree === p).length;
assert.deepStrictEqual([by("FREE"), by("PAID"), by("UNKNOWN")], [37, 15, 272]);
assert.strictEqual(new Set(items.map(x => x.id)).size, 324);

/* Filters + reviewed don't reappear */
let s = R.empty();
assert.strictEqual(R.visible(items, s, "all").length, 324);
assert.strictEqual(R.visible(items, s, "free").length, 37);
assert.strictEqual(R.visible(items, s, "paid").length, 15);
assert.strictEqual(R.visible(items, s, "unknown").length, 272);
assert.strictEqual(R.visible(items, s, "want").length, 0);
const [a, b, c] = items;
R.setNote(s, a.id, "for Emily");
R.decide(s, a.id, "want");
R.decide(s, b.id, "skip");
assert.strictEqual(R.visible(items, s, "all").length, 322);
assert.ok(!R.visible(items, s, "all").some(x => x.id === a.id || x.id === b.id));
assert.deepStrictEqual(R.visible(items, s, "want").map(x => x.id), [String(a.id)]);
assert.strictEqual(s.decisions[a.id].note, "for Emily", "note survives decision");
assert.strictEqual(R.reviewedCount(s, items), 2);

/* Queue job carries title + reel URL, dedupe key */
const job = R.queueJob(c);
assert.strictEqual(job.title, c.title);
assert.strictEqual(job.file_name, c.url);
assert.strictEqual(job.job_key, "file:" + c.url.toLowerCase());
assert.strictEqual(job.catalog_id, null);
R.decide(s, c.id, "queued", "u1", true);
assert.strictEqual(R.visible(items, s, "want").length, 2);
assert.deepStrictEqual(s.rank, [String(a.id), String(c.id)]);

/* Rank reorder + skip removes from rank */
R.moveRank(s, c.id, -1);
assert.deepStrictEqual(s.rank, [String(c.id), String(a.id)]);
R.moveRank(s, c.id, -1); /* at top: no-op */
assert.deepStrictEqual(s.rank, [String(c.id), String(a.id)]);
R.decide(s, a.id, "skip");
assert.deepStrictEqual(s.rank, [String(c.id)]);

/* Export/import round-trip, corrupt shapes guarded */
const exp = R.exportState(s, "2026-12-17T00:00:00Z");
const back = R.importState(JSON.parse(JSON.stringify(exp)));
assert.deepStrictEqual(back.decisions, R.normalize(s).decisions);
assert.deepStrictEqual(back.rank, s.rank);
assert.strictEqual(R.importState(null), null);
assert.strictEqual(R.importState({ nope: 1 }), null);
assert.deepStrictEqual(R.normalize("junk"), R.empty());
assert.deepStrictEqual(R.normalize({ decisions: [], rank: "x", filter: "bogus" }).filter, "all");

/* Static wiring: tab, panel, fixed Prev/Next clearance, version alignment */
const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
const css = fs.readFileSync(path.join(__dirname, "styles.css"), "utf8");
const tabs = fs.readFileSync(path.join(__dirname, "tabs.js"), "utf8");
assert.ok(html.includes('data-tab="review"') && html.includes('id="panel-review"'));
assert.ok(html.includes("printer-live-v52") && html.includes("review.js?v=52") && !html.includes("?v=51"));
assert.ok(html.includes("324 left to review · 0 reviewed") && html.includes('data-rv-filter="unknown"'));
assert.ok(tabs.includes('"review"') && tabs.includes("PrinterReviewTab"));
assert.ok(css.includes(".rv-prevnext{position:static") && css.includes(".rv-scroll{flex:1;min-height:0;overflow:hidden"),
  "v45 one slide: no scroll, Prev/Next in-flow never covering actions");
assert.ok(css.includes(".rv-media{flex:1;min-height:0") && css.includes("-webkit-line-clamp:2"),
  "media flexes, title/caption clamped so whole card fits one slide");
assert.ok(css.includes("@media(min-width:900px)") && css.includes(".rv-card{display:grid"),
  "desktop two-column card");
/* v44 Honeymoon style: summary + filter pills are intentionally pill-shaped */
assert.ok(css.includes(".rv-summary{") && css.includes("#panel-review{background:#0f2a2e"), "dark teal + summary pill");
assert.ok(css.includes('.rv-filters button[aria-pressed="true"]{background:#0f766e'), "selected filter teal filled");
assert.ok(css.includes(".rv-card{background:#fff8ec") && css.includes("border-radius:22px"), "large cream rounded card");
assert.ok(css.includes("font-family:Georgia") && css.includes(".rv-eyebrow{"), "serif title + category eyebrow");
assert.ok(css.includes(".rv-prevnext .rv-next{flex:1;background:#e11d78"), "big Next card button");
assert.ok(css.includes("@media(max-width:390px)") && css.includes("@media(max-width:320px)"), "320/390 phone widths");
assert.ok(css.includes('grid-template-areas:"main media" "foot media"'), "desktop 1280 two-column card");
const versions = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "versions.json"), "utf8"));
assert.ok(versions.apps["printer-live"].startsWith("52"), "versions.json printer-live 52");
const backup = fs.readFileSync(path.join(__dirname, "..", "apps-backup.js"), "utf8");
assert.ok(backup.includes('readKey("printer-live-review-v1")') &&
          backup.includes('writeKey("printer-live-review-v1"'),
  "unified backup round-trips review state");


/* v33: embed photo, shuffled deck, seen never repeats */
assert.ok(items.every(x => /^https:\/\/www\.instagram\.com\/(reel|p)\/[A-Za-z0-9_-]+\/embed\/$/.test(R.embedUrl(x))),
  "every card has an official embed URL");
assert.strictEqual(R.embedUrl({ url: "https://example.com/x" }), "");
let seed = 42; const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
let d = R.empty(); R.ensureOrder(d, items, rand);
assert.strictEqual(d.order.length, 324);
assert.strictEqual(new Set(d.order).size, 324, "deck is a permutation");
assert.notDeepStrictEqual(d.order, items.map(x => String(x.id)), "deck actually shuffled");
const orderBefore = d.order.slice();
R.ensureOrder(d, items, rand);
assert.deepStrictEqual(d.order, orderBefore, "saved order stable across loads");
/* Walk the whole deck: no card repeats, then exhausted */
const walked = [];
let nxt;
while ((nxt = R.nextCandidate(d, items, "all", walked))) { walked.push(String(nxt.id)); R.markSeen(d, nxt.id); }
assert.strictEqual(walked.length, 324);
assert.strictEqual(new Set(walked).size, 324, "no repeats walking deck");
assert.strictEqual(R.nextCandidate(d, items, "all", []), null, "seen deck exhausted, no repeat");
assert.strictEqual(R.seenCount(d, items), 324);
/* Seen/order survive export-import (new session continues, no repeats) */
const d2 = R.importState(JSON.parse(JSON.stringify(R.exportState(d))));
assert.deepStrictEqual(d2.order, d.order); assert.strictEqual(R.seenCount(d2, items), 324);
assert.strictEqual(R.nextCandidate(d2, items, "all", []), null);
/* Reshuffle: reviewed stay out, seen cleared only for unreviewed */
R.decide(d, walked[0], "skip"); R.decide(d, walked[1], "want");
R.reshuffle(d, items, rand);
assert.strictEqual(R.seenCount(d, items), 2, "only reviewed remain seen");
assert.strictEqual(R.visible(items, d, "all").length, 322);
const again = []; while ((nxt = R.nextCandidate(d, items, "all", again))) { again.push(String(nxt.id)); R.markSeen(d, nxt.id); }
assert.strictEqual(again.length, 322); assert.strictEqual(new Set(again).size, 322);
assert.ok(!again.includes(walked[0]) && !again.includes(walked[1]), "reviewed never return after reshuffle");
/* Filter deck respects seen */
let fd = R.empty(); R.ensureOrder(fd, items, rand);
const freeSeen = []; while ((nxt = R.nextCandidate(fd, items, "free", freeSeen))) { freeSeen.push(String(nxt.id)); R.markSeen(fd, nxt.id); }
assert.strictEqual(freeSeen.length, 37); assert.strictEqual(new Set(freeSeen).size, 37);
assert.ok(html.includes("data-rv-shuffle"), "Shuffle button in filters");
assert.ok(css.includes(".rv-embed{position:absolute"), "embed fills media well");
const reviewJs = fs.readFileSync(path.join(__dirname, "review.js"), "utf8");
assert.ok(reviewJs.includes("history = []") && reviewJs.includes("markSeen"), "session Prev + seen marking wired");

console.log("review-test: all assertions passed (324 cards, embed, shuffle/no-repeat deck, filters, decisions, queue job, rank, export round-trip)");

/* v44 card order + counter + actions wiring (static, logic above covers deck) */
const rv = reviewJs;
assert.ok(rv.indexOf("rv-eyebrow") < rv.indexOf("rv-media") &&
          rv.indexOf("rv-media") < rv.indexOf("rv-actions"), "eyebrow/title, media, then actions");
assert.ok(rv.includes('" of "') && rv.includes('" left"') && rv.includes("Next card"), "x of N left counter + Next card");
assert.ok(rv.includes('data-rv-act="want"') && rv.includes('data-rv-act="skip"') &&
          rv.includes("data-rv-queue") && rv.includes('id="rv-note"'), "Want/Skip/Queue/Note kept");
assert.ok(html.includes('class="rv-summary"') && html.includes("v52"), "summary pill, visible version");
assert.ok(html.includes('data-tab="review"') && html.includes("apps-home-back"), "back + tab reachable");
console.log("printer v44 style assertions passed");

/* v45 Later: file for later with tag, out of deck, browsable, round-trips */
let ls = R.empty(); R.ensureOrder(ls, items, rand);
const toy = items[10];
R.setNote(ls, toy.id, "ok when Patrick is older"); R.setTag(ls, toy.id, "Patrick older");
R.decide(ls, toy.id, "later");
assert.strictEqual(ls.decisions[toy.id].status, "later");
assert.strictEqual(ls.decisions[toy.id].tag, "Patrick older", "tag survives Later decision");
assert.strictEqual(ls.decisions[toy.id].note, "ok when Patrick is older");
assert.ok(!R.visible(items, ls, "all").some(x => x.id === toy.id), "later out of review deck");
assert.deepStrictEqual(R.visible(items, ls, "later").map(x => x.id), [String(toy.id)], "later filter lists it");
assert.ok(!ls.rank.includes(String(toy.id)), "later not in rank");
const lsBack = R.importState(JSON.parse(JSON.stringify(R.exportState(ls))));
assert.strictEqual(lsBack.decisions[toy.id].status, "later");
assert.strictEqual(lsBack.decisions[toy.id].tag, "Patrick older", "later+tag export/import round-trip");
assert.strictEqual(R.normalize({decisions:{x:{status:"later",tag:"Gift"}}}).decisions.x.tag, "Gift");
assert.ok(rv.includes('data-rv-act="later"') && rv.includes('id="rv-tag"') && rv.includes("Patrick older"),
  "Later button + tag input with Patrick older suggestion");
assert.ok(html.includes('data-rv-filter="later"'), "Later filter chip");
console.log("printer v45 one-slide + Later assertions passed");

/* v48 selections stay + combinable Any+Later, square insta, auto tags */
let cs=R.empty(); const cx=items[0];
R.decide(cs,cx.id,"queued","any",false); R.decide(cs,cx.id,"later","",null);
assert.ok(R.hasFlag(cs.decisions[cx.id],"queued")&&R.hasFlag(cs.decisions[cx.id],"later"),"Any+Later combine");
assert.ok(R.visible(items,cs,"later").some(x=>x.id===cx.id)&&R.visible(items,cs,"want").some(x=>x.id===cx.id));
assert.ok(cs.rank.includes(String(cx.id)),"queued+later stays ranked");
const csBack=R.importState(JSON.parse(JSON.stringify(R.exportState(cs))));
assert.ok(R.hasFlag(csBack.decisions[cx.id],"later")&&R.hasFlag(csBack.decisions[cx.id],"queued"),"flags round-trip");
assert.ok(R.TAG_CATEGORIES.length>=6&&["Baby","Toddler/child","Gags","Organization","Tools"].every(t=>R.TAG_CATEGORIES.includes(t)));
assert.ok(R.autoTags({title:"baby diaper holder",caption:"",category:""}).includes("Baby"));
assert.ok(R.autoTags({title:"funny toilet gag",caption:"",category:""}).includes("Gags"));
assert.ok(items.every(x=>R.autoTags(x).length>=1),"every card auto-tagged");
let ts=R.empty(); ts.decisions[cx.id]={status:"",flags:{},tags:R.autoTags(cx),note:"",tag:"",printer:"",online:false,at:""};
R.toggleTag(ts,cx.id,"Gags"); assert.ok(ts.decisions[cx.id].tags.includes("Gags")!==R.autoTags(cx).includes("Gags"));
assert.ok(!rv.includes("msg = text; advance()")&&rv.includes("selections stay; Next advances"),"no auto-advance on selection");
assert.ok(css.includes(".rv-media{flex:none;width:min(58vw,230px);aspect-ratio:1/1"),"smaller square insta");
assert.ok(css.includes(".rv-tags{display:flex")&&css.includes("overflow-x:auto"),"thin side-scroll tags");
console.log("printer v48 stay/square/tags assertions passed");

/* v50 tighten: video left, follow header cropped, small actions, import in settings */
assert.ok(!html.includes('id="rv-export"') && !html.includes('class="rv-head-btns"'), "no top Import/Export row");
assert.ok(html.indexOf('id="printer-settings"') < html.indexOf('id="rv-import-btn"'), "Import lives in Settings dialog");
assert.ok(html.includes('id="rv-settings"'), "settings cog on Review header");
assert.ok(rv.includes('class="rv-mid"') && rv.includes('class="rv-rail"'), "media left + right rail");
assert.ok(rv.indexOf("rv-media") < rv.indexOf("rv-rail") && rv.indexOf("rv-rail") < rv.indexOf("rv-actions"), "rail beside media, actions below");
assert.ok(css.includes(".rv-embed{position:absolute;left:0;top:-58px"), "embed profile/follow header cropped");
assert.ok(css.includes(".rv-media{flex:none;width:min(63vw,252px)") && css.includes("margin:0;border-radius:0 10px 10px 0"), "video tight to left, no side empty");
assert.ok(css.includes(".rv-actions button,.rv-queue button{min-height:32px"), "smaller Want/Later/Skip + Queue");
assert.ok(rv.includes("PrinterSettings.open") && rv.includes("rv-import-btn"), "cog opens settings, import bound there");
console.log("printer v50 tighten assertions passed");

/* v51 nightly: 2 new 3D Printing saves at front of deck, UNKNOWN evidence-only */
assert.deepStrictEqual(items.slice(5, 7).map(x => x.shortcode), ["DhUmFhhOUqZ", "DhA4XiQBW1J"]);
assert.ok(items.slice(5, 7).every(x => x.paidFree === "UNKNOWN" && x.evidence && x.collections.includes("3D Printing")));
console.log("printer v51 nightly assertions passed");

/* v52 nightly: 5 new 3D Printing saves at front of deck, evidence-only price tags */
assert.deepStrictEqual(items.slice(0, 5).map(x => x.shortcode), ["De4sjXJs-xz", "DhWrXIiTdNu", "Dg0kF7_I_j7", "DhWWrF_TKRm", "DhNHNXAR4FU"]);
assert.deepStrictEqual(items.slice(0, 5).map(x => x.paidFree), ["PAID", "UNKNOWN", "PAID", "PAID", "UNKNOWN"]);
assert.ok(items.slice(0, 5).every(x => x.evidence && x.collections.includes("3D Printing")));
console.log("printer v52 nightly assertions passed");
