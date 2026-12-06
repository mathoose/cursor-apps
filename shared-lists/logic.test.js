"use strict";

var assert = require("assert");
var L = require("./logic.js");

var t0 = "2026-10-10T12:00:00.000Z";
var t1 = "2026-10-10T12:05:00.000Z";
var t2 = "2026-10-10T12:10:00.000Z";

function seed() {
  var created = L.createList(L.emptyData(), {
    id: "list-a",
    category: "grocery",
    title: "This week",
    now: t0,
  });
  var withMilk = L.addItem(created.data, "list-a", "Milk", t0, "milk");
  var withBread = L.addItem(withMilk.data, "list-a", "Bread", t1, "bread");
  return withBread.data;
}

var sorted = L.visibleItems(L.findList(seed(), "list-a").items);
assert.strictEqual(sorted.map(function (it) { return it.text; }).join(","), "Bread,Milk");

var checked = L.toggleItem(seed(), "list-a", "bread", t2);
var afterCheck = L.visibleItems(L.findList(checked, "list-a").items);
assert.deepStrictEqual(afterCheck.map(function (it) { return it.text + (it.checked ? ":done" : ""); }), ["Milk", "Bread:done"]);

var unchecked = L.toggleItem(checked, "list-a", "bread", "2026-10-10T12:15:00.000Z");
var back = L.visibleItems(L.findList(unchecked, "list-a").items);
assert.strictEqual(back[0].text, "Bread");
assert.strictEqual(back[0].checked, false);
assert.ok(back.every(function (it) { return !it.deletedAt; }));

var copiedAll = L.copyList(checked, "list-a", null, { now: t2, id: "list-b" });
assert.strictEqual(copiedAll.copied, 2);
assert.ok(copiedAll.list.items.every(function (it) { return !it.checked; }));
assert.strictEqual(copiedAll.list.category, "grocery");
assert.strictEqual(L.displayTitle(copiedAll.list), "Copy of This week");

var copiedSome = L.copyList(seed(), "list-a", ["milk"], { now: t2, id: "list-c" });
assert.strictEqual(copiedSome.copied, 1);
assert.strictEqual(copiedSome.list.items[0].text, "Milk");

var packing = L.createList(seed(), { id: "pack", category: "packing", title: "Beach", now: t1 });
var earlier = L.earlierLists(copiedAll.data, "list-b");
assert.strictEqual(earlier.length, 1);
assert.strictEqual(earlier[0].id, "list-a");
assert.strictEqual(L.earlierLists(packing.data, "pack").length, 0);

var added = L.addFromList(copiedAll.data, "list-b", "list-a", null, { now: "2026-10-10T13:00:00.000Z" });
assert.strictEqual(added.added, 0);
assert.strictEqual(added.skipped, 2);

var onlyMilk = L.copyList(seed(), "list-a", ["milk"], { now: t2, id: "list-d" });
var plus = L.addFromList(onlyMilk.data, "list-d", "list-a", null, { now: "2026-10-10T13:00:00.000Z" });
assert.strictEqual(plus.added, 1);
assert.strictEqual(plus.skipped, 1);
assert.strictEqual(L.visibleItems(L.findList(plus.data, "list-d").items)[0].text, "Bread");

var phoneA = L.addItem(seed(), "list-a", "Eggs", t2, "eggs");
var phoneB = L.toggleItem(seed(), "list-a", "milk", t2);
var merged = L.mergeData(phoneA.data, phoneB);
var names = L.visibleItems(L.findList(merged, "list-a").items).map(function (it) {
  return it.text + (it.checked ? ":done" : "");
});
assert.deepStrictEqual(names, ["Eggs", "Bread", "Milk:done"]);

var detailed = L.setItemDetail(seed(), "list-a", "milk", "Last seen in guest room", t2);
assert.strictEqual(L.findList(detailed, "list-a").items.filter(function (it) { return it.id === "milk"; })[0].detail, "Last seen in guest room");
var whereSam = L.addItemComment(detailed, "list-a", "milk", "Hall closet", t2, { by: "Sam", id: "where-sam" });
var whereAlex = L.addItemComment(detailed, "list-a", "milk", "Blue suitcase", t2, { by: "Alex", id: "where-alex" });
var whereMerged = L.mergeData(whereSam, whereAlex);
var whereNotes = L.findList(whereMerged, "list-a").items.filter(function (it) { return it.id === "milk"; })[0].comments;
assert.ok(whereNotes.some(function (note) { return note.text === "Hall closet" && note.by === "Sam"; }));
assert.ok(whereNotes.some(function (note) { return note.text === "Blue suitcase" && note.by === "Alex"; }));
var removed = L.removeItem(seed(), "list-a", "milk", t2);
var removedNamed = L.removeItem(seed(), "list-a", "milk", t2, "Alex");
var acts = L.activityForList(removedNamed, "list-a");
assert.strictEqual(acts.length, 1);
assert.strictEqual(acts[0].by, "Alex");
assert.strictEqual(acts[0].itemText, "Milk");
var stale = seed();
var keepDelete = L.mergeData(removed, stale);
assert.ok(L.findList(keepDelete, "list-a").items.filter(function (it) { return it.id === "milk"; })[0].deletedAt);

assert.strictEqual(L.normalizeCode(" beach! "), "BEACH");
assert.strictEqual(L.codeError("ab"), "Use 4–12 letters or numbers.");
assert.strictEqual(L.codeError("home"), "");
assert.strictEqual(L.pinError("12"), "Use a PIN of 4–8 digits.");
assert.strictEqual(L.normalizePin("12-34"), "1234");

var groups = L.groupLists(packing.data);
assert.deepStrictEqual(groups.map(function (g) { return g.key; }), ["packing", "grocery"]);

var custom = L.createList(L.emptyData(), { id: "c1", category: "custom", customName: "Camping", now: t0 });
var custom2 = L.createList(custom.data, { id: "c2", category: "custom", customName: "camping", now: t1 });
assert.strictEqual(L.earlierLists(custom2.data, "c2")[0].id, "c1");

var styled = L.createList(L.emptyData(), {
  id: "prio",
  category: "custom",
  customName: "Daily",
  title: "Weekday errands",
  color: "pink",
  size: "small",
  repeatDays: ["fri", "mon", "tue", "wed", "thu"],
  now: t0,
});
assert.strictEqual(styled.list.color, "pink");
assert.strictEqual(styled.list.size, "small");
assert.strictEqual(L.repeatLabel(styled.list.repeatDays), "Mon–Fri");
assert.strictEqual(L.repeatsOn(styled.list, new Date("2026-10-10T15:00:00")), false);
assert.strictEqual(L.repeatsOn(styled.list, new Date("2026-10-12T15:00:00")), true);
var withItem = L.addItem(styled.data, "prio", "Call the school", t1, "call");
var copiedStyle = L.copyList(withItem.data, "prio", null, { now: t2, id: "prio-copy" });
assert.strictEqual(copiedStyle.list.color, "pink");
assert.strictEqual(copiedStyle.list.size, "small");
assert.strictEqual(copiedStyle.list.repeatDays.join(","), "mon,tue,wed,thu,fri");
var painted = L.setListStyle(styled.data, "prio", { color: "blue", size: "large" }, t2);
assert.strictEqual(L.findList(painted, "prio").color, "blue");
assert.strictEqual(L.findList(painted, "prio").size, "large");
assert.strictEqual(L.repeatLabel(L.findList(painted, "prio").repeatDays), "Mon–Fri");
var older = L.setListStyle(styled.data, "prio", { color: "mint" }, t0);
var newer = L.setListStyle(styled.data, "prio", { color: "peach" }, t2);
var kept = L.mergeData(older, newer);
assert.strictEqual(L.findList(kept, "prio").color, "peach");

var grocery = L.createGroceryStarter(L.emptyData(), { now: t0, id: "gro" });
assert.strictEqual(grocery.list.items.length, L.GROCERY_SUGGESTIONS.length);
assert.strictEqual(grocery.list.items[0].stock, "medium");
assert.strictEqual(grocery.list.items[0].usual, "yes");
var skip = L.setItemUsual(grocery.data, "gro", grocery.list.items[0].id, "no", t1);
assert.strictEqual(L.shopItems(L.findList(skip, "gro")).length, L.GROCERY_SUGGESTIONS.length - 1);
var cycled = L.cycleItemStock(skip, "gro", grocery.list.items[1].id, t2);
assert.strictEqual(L.findList(cycled, "gro").items[1].stock, "high");
var noted = L.addCardNote(cycled, "gro", "Shopping after work ~5pm", t2);
var groNotes = L.normalizeCardNotes(L.findList(noted, "gro"));
assert.strictEqual(groNotes.length, 1);
assert.strictEqual(groNotes[0].text, "Shopping after work ~5pm");
assert.strictEqual(groNotes[0].createdAt, t2);
assert.strictEqual(groNotes[0].by, "");
var named = L.addCardNote(noted, "gro", "Gate is B12", t2, { by: "Alex", link: "https://example.com/gates", id: "note-link" });
var namedNote = L.normalizeCardNotes(L.findList(named, "gro")).filter(function (n) { return n.id === "note-link"; })[0];
assert.strictEqual(namedNote.by, "Alex");
assert.strictEqual(namedNote.link, "https://example.com/gates");
var badLink = L.addCardNote(named, "gro", "nope", t2, { link: "javascript:alert(1)", id: "note-bad" });
assert.strictEqual(L.normalizeCardNotes(L.findList(badLink, "gro")).filter(function (n) { return n.id === "note-bad"; })[0].link, "");
var linkOnly = L.addCardNote(badLink, "gro", "", t2, { link: "example.com/map", by: "Sam", id: "note-url" });
assert.strictEqual(L.normalizeCardNotes(L.findList(linkOnly, "gro")).filter(function (n) { return n.id === "note-url"; })[0].link, "https://example.com/map");
var replied = L.addCardNote(noted, "gro", "Pick up milk too", t2);
assert.strictEqual(L.normalizeCardNotes(L.findList(replied, "gro")).length, 2);
var legacy = L.normalizeData({ lists: [{ id: "old", category: "grocery", cardNote: "Legacy blurb", createdAt: t0, updatedAt: t1, items: [] }] });
assert.strictEqual(L.normalizeCardNotes(L.findList(legacy, "old"))[0].text, "Legacy blurb");
assert.ok(L.formatLastChanged(t2, L.stamp(t2) + 120000).indexOf("m ago") !== -1);
assert.strictEqual(L.shouldOfferGroceryStarter(L.emptyData()), true);
assert.strictEqual(L.shouldOfferGroceryStarter(grocery.data), false);
var bought = L.toggleItem(grocery.data, "gro", grocery.list.items[2].id, t2);
var trip = L.createList(bought, { id: "trip", category: "grocery", title: "Saturday run", now: t2 });
var withEggs = L.addItem(trip.data, "trip", "Eggs", t2, "eggs");
var doneEggs = L.toggleItem(withEggs.data, "trip", "eggs", t2);
assert.strictEqual(L.groceryHistoryItems(doneEggs).length, 2);
var fromPast = L.createGroceryFromHistory(doneEggs, { now: "2026-10-11T12:00:00.000Z", id: "newgro" }, null);
assert.strictEqual(fromPast.copied, 2);
assert.strictEqual(L.shouldOfferGroceryStarter(fromPast.data), false);
assert.strictEqual(L.findList(fromPast.data, "newgro").items[0].checked, false);

assert.strictEqual(L.itemEmoji("Toothbrush"), "🪥");
assert.strictEqual(L.itemEmoji("Mattheus laptop"), "💻");
assert.strictEqual(L.itemEmoji("Brownie"), "🍫");
assert.strictEqual(L.itemEmoji("Random thing"), "");

var serverEmpty = {
  lists: [{
    id: "list-a",
    category: "grocery",
    title: "This week",
    items: [],
    createdAt: t0,
    updatedAt: t2,
  }],
  meta: { groceryStarterUsed: true, activity: [] },
};
var rescued = L.mergeData(seed(), serverEmpty);
assert.strictEqual(L.visibleItems(L.findList(rescued, "list-a").items).length, 2);

var phoneOnly = L.addItem(L.createList(L.emptyData(), {
  id: "phone-list",
  category: "todo",
  title: "On this phone",
  now: t0,
}).data, "phone-list", "Passport", t1, "passport").data;
var firstSync = L.mergeData(phoneOnly, { lists: [] });
assert.strictEqual(L.findList(firstSync, "phone-list").title, "On this phone");
assert.strictEqual(L.visibleItems(L.findList(firstSync, "phone-list").items)[0].text, "Passport");

var packingCache = {
  version: 1,
  activeCode: "TRIP",
  rooms: {
    TRIP: {
      pin: "1234",
      revision: 2,
      data: L.createList(L.emptyData(), { id: "pack-old", category: "packing", title: "Aruba", now: t0 }).data,
    },
  },
};
var fromPacking = L.listsFromStoredCache(packingCache);
assert.strictEqual(L.findList(fromPacking, "pack-old").title, "Aruba");
assert.strictEqual(L.findList(fromPacking, "pack-old").category, "packing");
assert.strictEqual(L.listsFromStoredCache({ version: 1, rooms: {} }), null);
assert.strictEqual(L.listsFromStoredCache(null), null);
var mergedPacking = L.mergeData(L.emptyData(), fromPacking);
assert.strictEqual(L.activeLists(mergedPacking).length, 1);

var ordered = L.reorderItems(seed(), "list-a", ["milk", "bread"], t2);
var orderNames = L.visibleItems(L.findList(ordered, "list-a").items).map(function (it) { return it.text; });
assert.deepStrictEqual(orderNames, ["Milk", "Bread"]);
var stillNewestFirst = L.visibleItems(L.findList(seed(), "list-a").items).map(function (it) { return it.text; });
assert.deepStrictEqual(stillNewestFirst, ["Bread", "Milk"]);
var filled = L.setListFullness(seed(), "list-a", 140, t2);
assert.strictEqual(L.findList(filled, "list-a").fullness, 100);
var olderFull = L.setListFullness(seed(), "list-a", 20, t0);
var newerFull = L.setListFullness(seed(), "list-a", 80, t2);
assert.strictEqual(L.findList(L.mergeData(olderFull, newerFull), "list-a").fullness, 80);

var groceries = L.groceryFromShoppingStore({
  items: [
    { id: "milk", text: "Milk", checked: false, createdAt: t0 },
    { id: "eggs", text: "Eggs", checked: true, createdAt: t1 },
    { id: "blank", text: "  ", checked: false },
  ],
});
assert.ok(groceries);
var groceryList = L.findList(groceries, "imported-groceries");
assert.strictEqual(L.displayTitle(groceryList), "Groceries");
assert.strictEqual(groceryList.category, "grocery");
assert.deepStrictEqual(L.visibleItems(groceryList.items).map(function (it) {
  return it.text + (it.checked ? ":done" : "");
}), ["Milk", "Eggs:done"]);
assert.strictEqual(L.groceryFromShoppingStore({ items: [] }), null);
assert.strictEqual(L.groceryFromShoppingStore(null), null);

console.log("shared-lists logic ok");
