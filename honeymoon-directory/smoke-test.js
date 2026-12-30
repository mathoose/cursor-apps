/* Honeymoon Directory v18 smoke test — run: node honeymoon-directory/smoke-test.js
   Asserts Portugal housing is booked (3 stays only, no booking options/prices)
   and boots app.js in a minimal DOM stub with legacy storage holding removed ids. */
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const dir = __dirname;
const dataSrc = fs.readFileSync(path.join(dir, "data.js"), "utf8");
const appSrc = fs.readFileSync(path.join(dir, "app.js"), "utf8");
const indexSrc = fs.readFileSync(path.join(dir, "index.html"), "utf8");

global.window = global;
eval(dataSrc);
const cards = global.HONEYMOON_CARDS;
assert.strictEqual(cards.length, 105, "105 cards");
const places = cards.filter(c => c.kind === "place");
const stays = cards.filter(c => c.kind === "hotel");
assert.strictEqual(places.length, 102, "102 places");
assert.strictEqual(places.reduce((n, c) => n + (c.reels || []).length, 0), 121, "121 reels");
assert.strictEqual(stays.length, 3, "exactly 3 stays");

const expect = [
  ["hotel-lisboa-prata-boutique-hotel", "Lisboa Prata Boutique Hotel", "Apr 18–19, 2027",
   "Check-in from 2:00 PM Apr 18, 2027", "Check-out before 11:59 PM Apr 19, 2027",
   "Rua da Prata, 116, Lisbon, 1100-420 Portugal", 38.71054, -9.13679, false],
  ["hotel-palacio-de-sintra-boutique-house", "Palácio de Sintra Boutique House", "Apr 19–20, 2027",
   "Check-in from 1:00 PM Apr 19, 2027", "Check-out before 11:59 PM Apr 20, 2027",
   "Rua Consiglieri Pedroso, 23, Sintra, 2710-550 Portugal", 38.795788, -9.392532, false],
  ["stay-central-historic-flat-river-views", "Central Historic Flat | Stunning River Views", "Apr 20–23, 2027",
   "Check-in from 2:00 PM Apr 20, 2027", "Check-out before 11:00 AM Apr 23, 2027",
   "Rua da Madalena, 1100-619, Lisbon, Portugal", 38.7106, -9.13546, true],
];
expect.forEach(([id, name, dates, ci, co, addr, lat, lng, approx], i) => {
  const c = stays[i];
  assert.strictEqual(c.id, id); assert.strictEqual(c.name, name);
  assert.strictEqual(c.hotel.booked, true, name + " booked");
  assert.strictEqual(c.hotel.datesLabel, dates);
  assert.strictEqual(c.hotel.checkIn, ci); assert.strictEqual(c.hotel.checkOut, co);
  assert.strictEqual(c.hotel.address, addr);
  assert.strictEqual(c.lat, lat); assert.strictEqual(c.lng, lng); assert.strictEqual(c.approx, approx);
  for (const k of ["expedia", "airbnb", "total", "freeCancel", "cancelText", "cancelDeadline", "lastSeen", "unavailable", "rating"])
    assert.ok(!(k in c.hotel), name + " must not carry " + k);
  assert.ok(!(c.tags || []).includes("airbnb"), name + " no airbnb tag");
});
for (const [label, src] of [["data.js", dataSrc], ["app.js", appSrc], ["index.html", indexSrc]]) {
  assert.ok(!/expedia\.com|airbnb\.com/i.test(src), label + ": no booking URLs");
  assert.ok(!/nothing booked|prices checked|free-cancel|Reserve on/i.test(src), label + ": no stale booking copy");
}
assert.ok(indexSrc.includes('class="ver">v18<'), "visible v18");
assert.ok(indexSrc.includes("Portugal housing BOOKED"), "header says booked");
assert.ok(indexSrc.includes("data.js?v=18") && indexSrc.includes("app.js?v=18") && indexSrc.includes("styles.css?v=18"), "cache-busts v18");
assert.ok(!/data-airbnb|airbnbOnly/.test(appSrc), "no Airbnb filter");
const versionsPath = path.join(dir, "..", "versions.json");
if (fs.existsSync(versionsPath)) {
  const v = JSON.parse(fs.readFileSync(versionsPath, "utf8"));
  assert.strictEqual(v.apps["honeymoon-directory"], "18 · Dec 30, 2026", "versions.json v18");
}
const feedPath = path.join(dir, "..", "project-hub", "feed.json");
if (fs.existsSync(feedPath)) {
  const f = JSON.parse(fs.readFileSync(feedPath, "utf8"));
  assert.strictEqual(f.entries[0].project, "honeymoon-directory");
  assert.strictEqual(f.entries[0].status, "v18");
  assert.deepStrictEqual(f.entries[0].tags, ["app", "honeymoon-directory"]);
}

/* --- boot/render smoke with legacy storage containing removed stay ids --- */
function makeEl() {
  return { innerHTML: "", textContent: "", hidden: false, children: [], dataset: {}, style: {},
    classList: { add() {}, remove() {}, toggle() {} },
    querySelectorAll: () => [], querySelector: () => makeEl() };
}
const els = {};
global.document = { getElementById: id => (els[id] = els[id] || makeEl()) };
const store = { "honeymoon-directory-v1": JSON.stringify({
  notes: { "airbnb-31880352": "old note", "place-pena-palace": "keep me" },
  favorites: ["airbnb-31880352", "place-pena-palace", "hotel-hotel-lx-rossio"],
  reviewed: ["hotel-browns-boutique-hotel", "place-quinta-da-regaleira"],
}) };
global.localStorage = { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } };
const markerClicks = [];
function markerStub(latlng, opts) {
  const m = { addTo: () => m, setIcon() {}, setZIndexOffset() {},
    on: (ev, fn) => { if (ev === "click") markerClicks.push({ title: opts && opts.title, fn }); } };
  return m;
}
const mapStub = { setView: () => mapStub, hasLayer: () => true, removeLayer() {}, invalidateSize() {}, panTo() {}, remove() {} };
global.L = { map: () => mapStub, tileLayer: () => ({ addTo() {} }),
  marker: markerStub, circleMarker: () => ({ addTo() {} }), divIcon: o => o };
global.scrollTo = () => {};
eval(appSrc);

const listHtml = els.list.innerHTML;
for (const [, name, dates] of expect) {
  assert.ok(listHtml.includes(name), "list shows " + name);
  assert.ok(listHtml.includes(dates), "list shows " + dates);
}
assert.ok(listHtml.includes("BOOKED"), "list shows BOOKED");
assert.ok(listHtml.includes("Booked stays · 3"), "stay group is just the 3 booked stays");
assert.ok(!/Airbnb|Expedia|Reserve|\$\d/.test(listHtml), "list has no booking/price copy");
assert.ok(els.toggles.innerHTML.includes("Booked stays"), "Booked stays filter");
assert.ok(!els.toggles.innerHTML.includes("Airbnb"), "no Airbnb filter button");
const st = global.HoneymoonReview.state();
assert.deepStrictEqual(st.favorites, ["place-pena-palace"], "removed favorite ids pruned, kept ones preserved");
assert.deepStrictEqual(st.reviewed, ["place-quinta-da-regaleira"], "removed reviewed ids pruned");
assert.strictEqual(st.notes["place-pena-palace"], "keep me", "notes preserved");
assert.ok(els.reviewCount.textContent.includes("to review"), "review count renders");

/* detail sheet for the booked flat via its map pin */
const flatClick = markerClicks.find(m => m.title && m.title.startsWith("Central Historic Flat"));
assert.ok(flatClick, "flat pin exists");
flatClick.fn();
const detailHtml = els.detail.innerHTML;
for (const s of ["BOOKED", "Apr 20–23, 2027", "Check-in from 2:00 PM Apr 20, 2027",
                 "Check-out before 11:00 AM Apr 23, 2027", "Rua da Madalena, 1100-619, Lisbon, Portugal"])
  assert.ok(detailHtml.includes(s), "detail shows " + s);
assert.ok(!/Reserve|Expedia|Airbnb|\$\d/.test(detailHtml), "detail has no booking/price copy");

/* review slider opens on a booked stay and can exit (navigation trap check) */
global.HoneymoonReview.openSlider("hotel-lisboa-prata-boutique-hotel");
assert.ok(els.card.innerHTML.includes("Lisboa Prata Boutique Hotel"), "slider shows booked stay");
assert.ok(els.card.innerHTML.includes("BOOKED"), "slider shows BOOKED");
assert.strictEqual(els.slider.hidden, false, "slider visible");
els.backDir.onclick();
assert.strictEqual(els.slider.hidden, true, "slider exits back to directory");
assert.strictEqual(els.directoryView.hidden, false, "directory visible again");

console.log("honeymoon-directory smoke: PASS (105 cards, 102 places/121 reels, 3 booked stays, no booking URLs/prices, boot+detail+slider OK)");
