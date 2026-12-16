"use strict";

var assert = require("assert");
var calc = require("./calc.js");

function approx(actual, expected, eps) {
  assert.ok(Math.abs(actual - expected) < (eps || 1e-6), actual + " ~= " + expected);
}

var splits = [{ date: "2020-08-31", numerator: 4, denominator: 1 }];
var dividends = [
  { date: "2020-07-01", amount: 0.5 },
  { date: "2020-08-01", amount: 0.82 },
  { date: "2020-08-07", amount: 0.205 },
];
var bars = [
  { date: "2020-07-31", close: 106 },
  { date: "2020-08-03", close: 125 },
  { date: "2020-09-01", close: 130 },
];
var quote = {
  currency: "USD",
  regularMarketPrice: 131,
  liveDate: "2020-09-02",
  bars: bars,
  dividends: dividends,
  splits: splits,
};
var lot = { id: "a", symbol: "AAPL", date: "2020-08-01", shares: 10, price: 500 };
var later = { id: "b", symbol: "AAPL", date: "2020-09-01", shares: 2, price: 130 };

assert.strictEqual(calc.splitFactor(splits, "2020-08-01"), 4);
assert.strictEqual(calc.splitFactor(splits, "2020-08-31"), 1);
assert.strictEqual(calc.splitFactor(splits, "2020-09-01"), 1);
assert.strictEqual(calc.adjustedShares(10, splits, "2020-08-01"), 40);
approx(calc.tradedClose(125, splits, "2020-08-03"), 500);
approx(calc.dividendsThrough(40, dividends, "2020-08-01", "2020-08-03"), 0);
approx(calc.dividendsThrough(40, dividends, "2020-08-01", "2020-09-01"), 8.2);
approx(calc.dividendsThrough(40, dividends, "2020-08-07", "2020-09-01"), 0);

var series = calc.buildValueSeries([lot, later], { AAPL: quote }, "2020-07-01", "2020-09-02");
var aug3 = series.filter(function (p) { return p.date === "2020-08-03"; })[0];
var sep1 = series.filter(function (p) { return p.date === "2020-09-01"; })[0];
assert.ok(series.every(function (p) { return p.date >= "2020-08-01"; }));
approx(aug3.value, 5000);
approx(aug3.cost, 5000);
approx(aug3.dividends, 0);
approx(sep1.value, 5200 + 260);
approx(sep1.cost, 5000 + 260);
approx(sep1.dividends, 8.2);

var bounds = calc.windowBounds("1M", "2026-11-20", "2020-08-01");
assert.strictEqual(bounds.start, "2026-10-21");
assert.strictEqual(bounds.end, "2026-11-20");
assert.strictEqual(calc.windowBounds("YTD", "2026-11-20").start, "2026-01-01");
assert.strictEqual(calc.windowBounds("1Y", "2026-11-20").start, "2025-11-20");
assert.strictEqual(calc.windowBounds("5Y", "2026-11-20").start, "2021-11-20");
assert.strictEqual(calc.windowBounds("all", "2026-11-20", "2020-08-01").start, "2020-08-01");

var sum = calc.summarize([lot, later], { AAPL: quote }, "2020-09-02");
approx(sum.value, 42 * 131);
approx(sum.cost, 5260);
approx(sum.dividends, 8.2);
var aaplLots = calc.attributeLots([lot, later], quote, "2020-09-02");
approx(aaplLots.a.dividends, 8.2);
approx(aaplLots.a.remaining, 40);
approx(aaplLots.a.value, 40 * 131);
approx(aaplLots.b.dividends, 0);
approx(aaplLots.b.remaining, 2);
assert.strictEqual(sum.currency, "USD");

var noLive = {
  currency: "USD",
  regularMarketPrice: null,
  liveDate: null,
  bars: bars,
  dividends: [],
  splits: splits,
};
var fromBars = calc.summarize([later], { AAPL: noLive }, "2020-09-01");
approx(fromBars.value, 260);

var missingPrice = calc.parseChart("X", {
  chart: {
    result: [{
      meta: { currency: "USD", exchangeTimezoneName: "America/New_York" },
      timestamp: [1600000000],
      indicators: { quote: [{ close: [10] }] },
    }],
  },
});
assert.strictEqual(missingPrice.regularMarketPrice, null);
assert.strictEqual(missingPrice.bars.length, 1);

var parsed = calc.parseChart("AAPL", {
  chart: {
    result: [{
      meta: {
        currency: "USD",
        exchangeTimezoneName: "America/New_York",
        shortName: "Apple",
        regularMarketPrice: 130.5,
        regularMarketTime: 1598990400,
      },
      timestamp: [1596465600, 1598976000],
      indicators: { quote: [{ close: [125.25, null] }] },
      events: {
        dividends: { d1: { amount: 0.205, date: 1596807000 } },
        splits: { s1: { date: 1598880600, numerator: 4, denominator: 1 } },
      },
    }],
  },
});
assert.strictEqual(parsed.shortName, "Apple");
assert.ok(parsed.bars.length >= 2);
assert.strictEqual(parsed.splits[0].numerator, 4);
approx(parsed.dividends[0].amount, 0.205);
assert.strictEqual(parsed.regularMarketPrice, 130.5);

function live() {
  var url = "https://query1.finance.yahoo.com/v8/finance/chart/AAPL?period1=1593561600&period2=1609459200&interval=1d&events=div,split";
  return fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } })
    .then(function (res) {
      if (!res.ok) throw new Error("Yahoo " + res.status);
      return res.json();
    })
    .then(function (payload) {
      var quoteLive = calc.parseChart("AAPL", payload);
      var split = quoteLive.splits.filter(function (s) { return s.date.indexOf("2020-08") === 0 && s.numerator === 4; })[0];
      var div = quoteLive.dividends.filter(function (d) { return d.date.indexOf("2020-08") === 0; })[0];
      assert.ok(split, "missing Aug 2020 split");
      assert.ok(div, "missing Aug 2020 dividend");
      approx(div.amount, 0.205, 0.0001);
      var pre = quoteLive.bars.filter(function (b) { return b.date === "2020-08-28"; })[0];
      assert.ok(pre && pre.close > 90 && pre.close < 180, "close should be split-adjusted, got " + (pre && pre.close));
      var held = calc.adjustedShares(10, quoteLive.splits, "2020-08-01");
      assert.strictEqual(held, 40);
      approx(calc.tradedClose(pre.close, quoteLive.splits, pre.date), pre.close * 4);
      console.log("live AAPL split", split.date, "dividend", div.date, div.amount, "unwound close", (pre.close * 4).toFixed(2));
    });
}

var roundTrip = [
  { id: "b1", symbol: "TEST", date: "2026-01-02", side: "buy", shares: 10, price: 10, amount: 100 },
  { id: "s1", symbol: "TEST", date: "2026-01-05", side: "sell", shares: 10, price: 12, amount: 120, seq: 1 },
];
var flat = calc.positionAt(roundTrip, { bars: [], splits: [], dividends: [] }, "2026-01-05");
assert.strictEqual(flat.shares, 0);
assert.strictEqual(flat.basis, 0);
approx(flat.bought, 100);
approx(flat.sold, 120);
approx(flat.value, 0);
var closed = calc.buildValueSeries(roundTrip, { TEST: { bars: [], splits: [], dividends: [] } }, "2026-01-01", "2026-01-06");
var closedDay = closed.filter(function (p) { return p.date === "2026-01-05"; })[0];
approx(closedDay.value, 0);
approx(closedDay.cost, 0);

var splitLots = [
  { id: "b", symbol: "TEST", date: "2026-02-01", side: "buy", shares: 10, price: 5, amount: 50 },
  { id: "sp", symbol: "TEST", date: "2026-02-10", side: "split", numerator: 1, denominator: 5 },
  { id: "d", symbol: "TEST", date: "2026-02-15", side: "dividend", amount: 2 },
];
var afterSplit = calc.positionAt(splitLots, { bars: [], splits: [], dividends: [] }, "2026-02-15");
approx(afterSplit.shares, 2);
approx(afterSplit.dividends, 2);
approx(afterSplit.bought, 50);
approx(afterSplit.cashBasis, 50);

var lotsForTrades = [
  { id: "a", symbol: "TEST", date: "2026-01-01", side: "buy", shares: 10, price: 10, amount: 100, seq: 1 },
  { id: "d1", symbol: "TEST", date: "2026-02-01", side: "dividend", amount: 10, seq: 1 },
  { id: "s", symbol: "TEST", date: "2026-03-01", side: "sell", shares: 4, price: 12, amount: 48, seq: 1 },
  { id: "b", symbol: "TEST", date: "2026-04-01", side: "buy", shares: 5, price: 8, amount: 40, seq: 1 },
  { id: "d2", symbol: "TEST", date: "2026-05-01", side: "dividend", amount: 11, seq: 1 },
];
var tradeQuote = { bars: [], splits: [], dividends: [], regularMarketPrice: 20, liveDate: "2026-05-02", currency: "USD" };
var attributed = calc.attributeLots(lotsForTrades, tradeQuote, "2026-05-02");
approx(attributed.a.remaining, 6);
approx(attributed.a.dividends, 16);
approx(attributed.a.cost, 100);
approx(attributed.a.value, 120);
approx(attributed.b.remaining, 5);
approx(attributed.b.dividends, 5);
approx(attributed.b.cost, 40);
approx(attributed.b.value, 100);
var tradeSum = calc.summarize(lotsForTrades, { TEST: tradeQuote }, "2026-05-02");
approx(tradeSum.cashBasis, 92);
approx(tradeSum.value, 220);
approx(tradeSum.dividends, 21);

// v5 paired bars: Nov 30 SQQQ buy $786.62 -> $911.75 = +$125.13 (+15.9%)
var nov30 = calc.purchaseReturn({ adjusted: 18.0046, remaining: 18.0046, cost: 786.62, value: 911.75, dividends: 0 }, true);
approx(nov30.gain, 125.13, 0.01);
approx(nov30.pct, 0.1591, 0.001);
var loser = calc.purchaseReturn({ adjusted: 10, remaining: 10, cost: 1000, value: 800, dividends: 0 }, true);
approx(loser.gain, -200); approx(loser.pct, -0.2);
var partial = calc.purchaseReturn({ adjusted: 10, remaining: 6, cost: 100, value: 120, dividends: 16 }, true);
approx(partial.costBasis, 100); approx(partial.gain, 36); // value+div-full cost
var soldLot = calc.purchaseReturn({ adjusted: 10, remaining: 0, cost: 100, value: 0, proceeds: 130, dividends: 5 }, true);
approx(soldLot.gain, 35); approx(soldLot.pct, 0.35); assert.strictEqual(soldLot.soldOut, true);
var pairItems = [
  { cost: 786.62, shares: 18.0046, gain: 125.13, pct: 0.1591, costBasis: 786.62 },
  { cost: 1000, shares: 21.4395, gain: -200, pct: -0.2, costBasis: 1000 },
];
// Buy $ + Return $: one shared dollar scale
var dollarBars = calc.pairBarFractions(pairItems, "dollars", "dollars");
approx(dollarBars[1].purchase, 1); approx(dollarBars[0].purchase, 0.78662, 1e-4);
approx(dollarBars[0].gain, 0.12513, 1e-4); approx(dollarBars[1].gain, -0.2, 1e-9);
// Buy $ + Return %: return scaled by % (max |%| = 20)
var pctBars = calc.pairBarFractions(pairItems, "dollars", "percent");
approx(pctBars[0].purchase, 0.78662, 1e-4);
approx(pctBars[0].gain, 15.91 / 20, 1e-4); approx(pctBars[1].gain, -1);
// Buy Shares + Return % and $: buy by shares, return own scale
var sharePct = calc.pairBarFractions(pairItems, "shares", "percent");
approx(sharePct[1].purchase, 1); approx(sharePct[0].purchase, 18.0046 / 21.4395, 1e-6);
approx(sharePct[0].gain, 15.91 / 20, 1e-4); approx(sharePct[1].gain, -1);
var shareDollar = calc.pairBarFractions(pairItems, "shares", "dollars");
approx(shareDollar[1].gain, -1); approx(shareDollar[0].gain, 125.13 / 200, 1e-6);
// Scales for axis labels
var sc = calc.pairPlotScales(pairItems, "dollars", "percent");
approx(sc.buyScale, 1000); approx(sc.returnScale, 20); approx(sc.returnMax, 15.91, 1e-6); approx(sc.returnMin, -20);
assert.strictEqual(sc.shared, false);
assert.strictEqual(calc.pairPlotScales(pairItems, "dollars", "dollars").shared, true);
// pct derived from gain/costBasis when pct missing; sold-out gain null -> 0
approx(calc.pairBarFractions([{ cost: 500, shares: 5, gain: 50, costBasis: 500 }], "dollars", "percent")[0].gain, 1);
approx(calc.pairBarFractions([{ cost: 500, shares: 5, gain: null }], "dollars", "percent")[0].gain, 0);

// v7 timeline: first buy -> before 2nd buy; sold lot realized
var tlLots = [
  { id: "f1", symbol: "SQQQ", date: "2025-03-03", side: "buy", shares: 27, price: 100, amount: 2700, seq: 1 },
  { id: "f2", symbol: "SQQQ", date: "2025-03-20", side: "buy", shares: 10, price: 80, amount: 800, seq: 1 },
  { id: "fs", symbol: "SQQQ", date: "2025-04-01", side: "sell", shares: 37, price: 90, amount: 3330, seq: 1 },
];
var tlQuote = { bars: [{ date: "2025-03-19", close: 90 }], splits: [], dividends: [], regularMarketPrice: 90, liveDate: "2025-04-02", currency: "USD" };
var tl = calc.buyTimeline(tlLots, tlQuote, "2025-04-02", true);
assert.strictEqual(tl.length, 2);
approx(tl[0].cost, 2700); approx(tl[0].beforeNext.shares, 27);
approx(tl[0].beforeNext.basis, 2700); approx(tl[0].beforeNext.avgCost, 100);
approx(tl[0].beforeNext.value, 2430); approx(tl[0].beforeNext.gain, -270); approx(tl[0].beforeNext.pct, -0.1);
assert.strictEqual(tl[0].beforeNext.priceSource, "close");
approx(tl[0].outcome.proceeds, 2430); approx(tl[0].outcome.gain, -270);
approx(tl[1].outcome.proceeds, 900); approx(tl[1].outcome.gain, 100);
assert.strictEqual(tl[0].outcome.soldOut, true);
// proxy when no bar before next buy
var tlProxy = calc.buyTimeline(tlLots.slice(0, 2), { bars: [], splits: [], dividends: [] }, "2025-03-20", true);
assert.strictEqual(tlProxy[0].beforeNext.priceSource, "next-buy-price");
approx(tlProxy[0].beforeNext.value, 27 * 80);

// v8: since-May filter, one-bar segments, shown-buys summary
var v8rows = [
  { id: "apr", date: "2026-04-30", cost: 475, outcome: { gain: -121 } },
  { id: "may1", date: "2026-05-01", cost: 1000, outcome: { gain: 84 } },
  { id: "nov", date: "2026-11-30", cost: 786.62, outcome: { gain: 125.13 } },
];
assert.strictEqual(calc.SINCE_MAY, "2026-05-01");
assert.deepStrictEqual(calc.filterBuys(v8rows, "since-may").map(function (r) { return r.id; }), ["may1", "nov"]);
assert.strictEqual(calc.filterBuys(v8rows, "all").length, 3);
assert.strictEqual(calc.filterBuys(v8rows, undefined).length, 2, "default since May");
approx(calc.outcomeNow(v8rows[2]), 911.75);
assert.strictEqual(calc.outcomeNow({ cost: 10, outcome: { gain: null } }), null);
// shared $ scale = biggest bought-or-now among shown (1084 May now)
approx(calc.buyBarScale(calc.filterBuys(v8rows, "since-may")), 1084);
var upSeg = calc.buyBarSegments(1000, 1180, 1180);
approx(upSeg.grey, 1000 / 1180); approx(upSeg.seg, 180 / 1180); assert.strictEqual(upSeg.cls, "up");
approx(upSeg.grey + upSeg.seg, 1, 1e-9);
var downSeg = calc.buyBarSegments(1000, 800, 1000);
approx(downSeg.grey, 0.8); approx(downSeg.seg, 0.2); assert.strictEqual(downSeg.cls, "down");
var flatSeg = calc.buyBarSegments(500, null, 1000);
approx(flatSeg.grey, 0.5); approx(flatSeg.seg, 0); assert.strictEqual(flatSeg.cls, "flat");
var v8sum = calc.summarizeBuys(calc.filterBuys(v8rows, "since-may"));
assert.strictEqual(v8sum.count, 2);
approx(v8sum.bought, 1786.62); approx(v8sum.now, 1995.75); approx(v8sum.gain, 209.13);
approx(v8sum.pct, 209.13 / 1786.62);
assert.strictEqual(calc.summarizeBuys([{ cost: 10, outcome: { gain: null } }]).now, null);


live().then(function () {
  console.log("calc.test.js ok");
}).catch(function (err) {
  console.error(err);
  process.exit(1);
});
