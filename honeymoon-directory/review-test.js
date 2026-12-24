/* Honeymoon Directory reviewer tests: node honeymoon-directory/review-test.js
   Seen once: reviewed OR favorited OR ranked never reappears in To review. */
"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const dir = __dirname;
const dataJs = fs.readFileSync(path.join(dir, "data.js"), "utf8");
const appJs = fs.readFileSync(path.join(dir, "app.js"), "utf8");

function el(id) {
  return { id, innerHTML: "", textContent: "", hidden: false, disabled: false,
    children: [], dataset: {}, style: {}, value: "",
    classList: { add() {}, remove() {}, toggle() {} },
    querySelectorAll(sel) {
      if (sel === "[data-act]") {
        const acts = [...this.innerHTML.matchAll(/data-act="(\w+)"/g)].map(m => m[1]);
        this._btns = acts.map(a => ({ dataset: { act: a }, onclick: null }));
        return this._btns;
      }
      return [];
    },
    querySelector() { return el("q"); } };
}
function boot(storage) {
  const els = {};
  const store = Object.assign({}, storage);
  const map = { setView() { return map; }, panTo() {}, invalidateSize() {}, remove() {},
    hasLayer() { return true; }, removeLayer() {} };
  const marker = () => ({ on() { return this; }, addTo() { return this; }, setIcon() {}, setZIndexOffset() {} });
  const sandbox = {
    console, JSON, Object, Array, String, Number,
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; } },
    document: { getElementById: id => (els[id] = els[id] || el(id)) },
    L: { map: () => map, tileLayer: () => ({ addTo() {} }), marker,
         divIcon: o => o, circleMarker: () => ({ addTo() {} }) },
    setTimeout: fn => fn(),
  };
  sandbox.window = sandbox; sandbox.window.scrollTo = () => {};
  vm.createContext(sandbox);
  vm.runInContext(dataJs, sandbox);
  vm.runInContext(appJs, sandbox);
  return { sandbox, els, store, R: sandbox.HoneymoonReview, cards: sandbox.HONEYMOON_CARDS };
}
const KEY = "honeymoon-directory-v1";

/* Default favorites: Pena Palace ♥#1 + Regaleira are seen, never queued */
let b = boot({});
assert.ok(b.cards.length >= 124, "cards loaded: " + b.cards.length);
assert.strictEqual(b.R.favRank("place-pena-palace"), 1);
assert.ok(b.R.isSeen("place-pena-palace") && b.R.isSeen("place-quinta-da-regaleira"));
b.R.openSlider();
assert.ok(!b.R.queue().some(c => c.id === "place-pena-palace"), "Pena not in To review");
assert.strictEqual(b.R.queue().length, b.cards.length - 2);
assert.strictEqual(b.R.leftCount(), b.cards.length - 2);
assert.strictEqual(b.R.seenCount(), 2);
assert.ok(b.els.reviewCount.textContent.includes(b.R.leftCount() + " to review"));
assert.ok(b.els.reviewSummary.textContent.includes("left to review") &&
          b.els.reviewSummary.textContent.includes("2 seen"), b.els.reviewSummary.textContent);
assert.ok(!b.els.card.innerHTML.includes("<h2>Pena Palace</h2>"), "first card is not Pena");

/* Favorited + reviewed + ranked (ranks map) all excluded; counts add up */
const other = b.cards[5].id, third = b.cards[6].id;
b = boot({ [KEY]: JSON.stringify({ notes: { [other]: "keep me" },
  favorites: ["place-pena-palace"], reviewed: [other], ranks: { [third]: 2 } }) });
b.R.openSlider();
[ "place-pena-palace", other, third ].forEach(id =>
  assert.ok(!b.R.queue().some(c => c.id === id), id + " excluded"));
assert.strictEqual(b.R.seenCount(), 3);
assert.strictEqual(b.R.leftCount() + b.R.seenCount(), b.cards.length);
/* Export/import shape: unknown fields + notes round-trip untouched */
const round = JSON.parse(JSON.stringify(b.R.state()));
assert.strictEqual(round.notes[other], "keep me");
assert.deepStrictEqual(round.favorites, ["place-pena-palace"]);
assert.strictEqual(round.ranks[third], 2);

/* Favorite during review removes the card and advances to next unseen */
b = boot({});
b.R.openSlider();
const first = b.R.queue()[0], second = b.R.queue()[1];
const favBtn = b.els.card._btns.find(x => x.dataset.act === "fav");
assert.ok(favBtn && favBtn.onclick, "favorite button wired");
favBtn.onclick();
assert.ok(b.R.isFav(first.id) && b.R.isSeen(first.id));
assert.ok(!b.R.queue().some(c => c.id === first.id), "favorited card leaves queue");
assert.strictEqual(b.R.queue()[0].id, second.id, "next unseen slides in");
assert.ok(b.els.card.innerHTML.includes(second.name.replace(/&/g, "&amp;")), "card advanced");
assert.strictEqual(JSON.parse(b.store[KEY]).favorites.includes(first.id), true, "persisted");

/* Un-favoriting a never-reviewed place lets it return */
b.R.openSlider("place-pena-palace"); /* explicit one-card look, no un-favorite */
assert.strictEqual(b.R.queue().length, 1);
assert.ok(b.R.isFav("place-pena-palace"), "explicit look does not un-favorite");
b.els.card._btns.find(x => x.dataset.act === "fav").onclick();
assert.ok(!b.R.isFav("place-pena-palace"));
b.R.openSlider();
assert.ok(b.R.queue().some(c => c.id === "place-pena-palace"), "un-favorited returns to queue");

/* Boot: empty, corrupt and wrong-shape storage never blank the app */
for (const bad of ["{oops", JSON.stringify({ favorites: "x", reviewed: 42, notes: [] }), "null"]) {
  const bb = boot({ [KEY]: bad });
  assert.ok(bb.R && bb.R.queue !== undefined);
  bb.R.openSlider();
  assert.ok(bb.R.queue().length > 0, "queue renders after corrupt storage");
}

/* Static: version alignment, summary pill, fixed bar clearance, widths */
const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
const css = fs.readFileSync(path.join(dir, "styles.css"), "utf8");
assert.ok(html.includes("v14") && html.includes("app.js?v=14") && html.includes('id="reviewSummary"'));
assert.ok(html.includes("each place shows once"));
assert.ok(css.includes(".review-summary{") && css.includes("border-radius:999px"), "summary pill");
assert.ok(css.includes("#slider{background:#0f2a2e") && css.includes(".cardbox{background:#fff8ec"), "teal + cream card");
assert.ok(css.includes("padding:14px 12px 96px"), "content clearance above fixed review bar");
assert.ok(css.includes(".review-bar{position:fixed") && css.includes("@media(max-width:390px)") &&
          css.includes("@media(min-width:900px)"), "phone + desktop layouts");
const versions = JSON.parse(fs.readFileSync(path.join(dir, "..", "versions.json"), "utf8"));
assert.ok(versions.apps["honeymoon-directory"].startsWith("14"), "versions.json honeymoon 14");

console.log("honeymoon review-test: all assertions passed (Pena ♥#1 excluded, favorite advances, un-favorite returns, corrupt boot, v14)");
