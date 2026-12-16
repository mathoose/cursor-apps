import assert from "node:assert";
import fs from "node:fs";
const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = fs.readFileSync(new URL("../app.js", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("../styles.css", import.meta.url), "utf8");
assert.ok(html.includes("stock-purchases-v8") && html.includes("app.js?v=8") && html.includes("styles.css?v=8") && html.includes("calc.js?v=8"));
assert.ok(html.includes('id="rangeMode"') && html.includes('data-mode="since-may"') && html.includes("Since May"), "range toggle");
assert.ok(app.includes('rangeMode: "since-may"'), "default since May");
assert.ok(app.includes("filterBuys") && app.includes("buyBarSegments") && app.includes("summarizeBuys"));
assert.ok(!app.includes("Before next buy") && !app.includes("story-bar"), "no before-next bar in main list");
assert.ok(app.includes("Whole position"), "whole position only in tap detail");
assert.ok(app.includes("Since May 2026") && app.includes("full width ="), "summary + scale label");
assert.ok(html.includes('id="returnMode"') && html.includes('data-mode="shares"'), "buy/return toggles kept");
assert.ok(app.includes("stock-purchases-ui-v1") && app.includes("stock-purchases-v1"), "keys preserved");
assert.ok(css.includes(".buy-bar") && css.includes(".seg-grey") && css.includes("max-width:390px"), "390 layout");
// windows moved into value card, after its summary
assert.ok(html.indexOf('id="windows"') > html.indexOf("Value over time"), "windows with value plot");
console.log("smoke ok");
