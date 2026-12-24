/* Printer Live Review tests: node printer-live/review-test.js */
"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const R = require("./review.js");
const data = JSON.parse(fs.readFileSync(path.join(__dirname, "review-data.json"), "utf8"));
const items = data.items;

/* Dataset: 312 print-only, no tricks/tips, price split, no images */
assert.strictEqual(items.length, 312);
assert.strictEqual(data.total, 312);
assert.ok(items.every(x => x.url && x.title && x.username && x.category));
assert.ok(items.every(x => x.image === null));
assert.ok(!JSON.stringify(items).includes("Slicer tricks"));
assert.ok(!JSON.stringify(items).includes("Tips & techniques"));
const by = p => items.filter(x => x.paidFree === p).length;
assert.deepStrictEqual([by("FREE"), by("PAID"), by("UNKNOWN")], [36, 12, 264]);
assert.strictEqual(new Set(items.map(x => x.id)).size, 312);

/* Filters + reviewed don't reappear */
let s = R.empty();
assert.strictEqual(R.visible(items, s, "all").length, 312);
assert.strictEqual(R.visible(items, s, "free").length, 36);
assert.strictEqual(R.visible(items, s, "paid").length, 12);
assert.strictEqual(R.visible(items, s, "unknown").length, 264);
assert.strictEqual(R.visible(items, s, "want").length, 0);
const [a, b, c] = items;
R.setNote(s, a.id, "for Emily");
R.decide(s, a.id, "want");
R.decide(s, b.id, "skip");
assert.strictEqual(R.visible(items, s, "all").length, 310);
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
assert.ok(html.includes("printer-live-v44") && html.includes("review.js?v=44") && !html.includes("?v=43"));
assert.ok(html.includes("312 left to review · 0 reviewed") && html.includes('data-rv-filter="unknown"'));
assert.ok(tabs.includes('"review"') && tabs.includes("PrinterReviewTab"));
assert.ok(css.includes(".rv-prevnext{position:fixed") && css.includes(".rv-scroll{padding:10px 10px 150px"),
  "Prev/Next fixed above nav, content clearance so actions are never covered");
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
assert.ok(versions.apps["printer-live"].startsWith("44"), "versions.json printer-live 44");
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
assert.strictEqual(d.order.length, 312);
assert.strictEqual(new Set(d.order).size, 312, "deck is a permutation");
assert.notDeepStrictEqual(d.order, items.map(x => String(x.id)), "deck actually shuffled");
const orderBefore = d.order.slice();
R.ensureOrder(d, items, rand);
assert.deepStrictEqual(d.order, orderBefore, "saved order stable across loads");
/* Walk the whole deck: no card repeats, then exhausted */
const walked = [];
let nxt;
while ((nxt = R.nextCandidate(d, items, "all", walked))) { walked.push(String(nxt.id)); R.markSeen(d, nxt.id); }
assert.strictEqual(walked.length, 312);
assert.strictEqual(new Set(walked).size, 312, "no repeats walking deck");
assert.strictEqual(R.nextCandidate(d, items, "all", []), null, "seen deck exhausted, no repeat");
assert.strictEqual(R.seenCount(d, items), 312);
/* Seen/order survive export-import (new session continues, no repeats) */
const d2 = R.importState(JSON.parse(JSON.stringify(R.exportState(d))));
assert.deepStrictEqual(d2.order, d.order); assert.strictEqual(R.seenCount(d2, items), 312);
assert.strictEqual(R.nextCandidate(d2, items, "all", []), null);
/* Reshuffle: reviewed stay out, seen cleared only for unreviewed */
R.decide(d, walked[0], "skip"); R.decide(d, walked[1], "want");
R.reshuffle(d, items, rand);
assert.strictEqual(R.seenCount(d, items), 2, "only reviewed remain seen");
assert.strictEqual(R.visible(items, d, "all").length, 310);
const again = []; while ((nxt = R.nextCandidate(d, items, "all", again))) { again.push(String(nxt.id)); R.markSeen(d, nxt.id); }
assert.strictEqual(again.length, 310); assert.strictEqual(new Set(again).size, 310);
assert.ok(!again.includes(walked[0]) && !again.includes(walked[1]), "reviewed never return after reshuffle");
/* Filter deck respects seen */
let fd = R.empty(); R.ensureOrder(fd, items, rand);
const freeSeen = []; while ((nxt = R.nextCandidate(fd, items, "free", freeSeen))) { freeSeen.push(String(nxt.id)); R.markSeen(fd, nxt.id); }
assert.strictEqual(freeSeen.length, 36); assert.strictEqual(new Set(freeSeen).size, 36);
assert.ok(html.includes("data-rv-shuffle"), "Shuffle button in filters");
assert.ok(css.includes(".rv-embed{position:absolute"), "embed fills media well");
const reviewJs = fs.readFileSync(path.join(__dirname, "review.js"), "utf8");
assert.ok(reviewJs.includes("history = []") && reviewJs.includes("markSeen"), "session Prev + seen marking wired");

console.log("review-test: all assertions passed (312 cards, embed, shuffle/no-repeat deck, filters, decisions, queue job, rank, export round-trip)");

/* v44 card order + counter + actions wiring (static, logic above covers deck) */
const rv = reviewJs;
assert.ok(rv.indexOf("rv-eyebrow") < rv.indexOf("rv-media") &&
          rv.indexOf("rv-media") < rv.indexOf("rv-actions"), "eyebrow/title, media, then actions");
assert.ok(rv.includes('" of "') && rv.includes('" left"') && rv.includes("Next card"), "x of N left counter + Next card");
assert.ok(rv.includes('data-rv-act="want"') && rv.includes('data-rv-act="skip"') &&
          rv.includes("data-rv-queue") && rv.includes('id="rv-note"'), "Want/Skip/Queue/Note kept");
assert.ok(html.includes('class="rv-summary"') && html.includes("v44") &&
          html.includes('id="rv-export" data-export-days'), "summary pill, visible version, Export bubble hook");
assert.ok(html.includes('data-tab="review"') && html.includes("apps-home-back"), "back + tab reachable");
console.log("printer v44 style assertions passed");
