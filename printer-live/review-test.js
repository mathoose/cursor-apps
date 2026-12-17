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
assert.ok(html.includes("printer-live-v32") && html.includes("review.js?v=32") && !html.includes("?v=31"));
assert.ok(html.includes("0 / 312 reviewed") && html.includes('data-rv-filter="unknown"'));
assert.ok(tabs.includes('"review"') && tabs.includes("PrinterReviewTab"));
assert.ok(css.includes(".rv-prevnext{position:fixed") && css.includes("padding:5px 8px 132px"),
  "Prev/Next fixed above nav, content clearance");
assert.ok(css.includes("@media(min-width:900px)") && css.includes(".rv-card{display:grid"),
  "desktop two-column card");
assert.ok(!/\.rv-[^{]*\{[^}]*border-radius:(9|999)/.test(css), "no round bubbles in review CSS");
const versions = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "versions.json"), "utf8"));
assert.ok(versions.apps["printer-live"].startsWith("32"), "versions.json printer-live 32");
const backup = fs.readFileSync(path.join(__dirname, "..", "apps-backup.js"), "utf8");
assert.ok(backup.includes('readKey("printer-live-review-v1")') &&
          backup.includes('writeKey("printer-live-review-v1"'),
  "unified backup round-trips review state");

console.log("review-test: all assertions passed (312 cards, filters, decisions, queue job, rank, export round-trip)");
