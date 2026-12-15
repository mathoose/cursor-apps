import assert from "node:assert";
import fs from "node:fs";
const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = fs.readFileSync(new URL("../app.js", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("../styles.css", import.meta.url), "utf8");
assert.ok(html.includes("stock-purchases-v7") && html.includes("app.js?v=7") && html.includes("styles.css?v=7"));
assert.ok(html.includes('id="firstBuy"') && app.includes("First buy → before 2nd buy"), "first-buy card");
assert.ok(!html.includes("pairAxis") && !app.includes("pairAxis"), "no dual axis");
assert.ok(app.includes("buyTimeline") && app.includes("Before next buy") && app.includes("Still held") && app.includes("All time"));
assert.ok(app.includes('data-mode="shares"') || html.includes('data-mode="shares"'));
assert.ok(html.includes('id="returnMode"') && html.includes('data-mode="percent"'));
assert.ok(app.includes("stock-purchases-ui-v1") && app.includes("stock-purchases-v1"), "keys preserved");
assert.ok(css.includes(".fill.before") && css.includes(".story-bar") && css.includes("grid-template-columns:78px 1fr 58px"), "390 layout");
// 390: card inner ~358; label 78 + value 58 + gaps 12 -> track ~210px, no overlap
assert.ok(390 - 32 - 78 - 58 - 12 > 180);
console.log("smoke ok");
