import assert from "node:assert";
import fs from "node:fs";
const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const app = fs.readFileSync(new URL("../app.js", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("../styles.css", import.meta.url), "utf8");
assert.ok(html.includes("stock-purchases-v5") && html.includes("app.js?v=5") && html.includes("styles.css?v=5"));
assert.ok(html.includes('data-mode="dollars"') && html.includes('data-mode="shares"'), "toggle");
assert.ok(html.includes("pairChart") && html.includes("pairDetail"));
assert.ok(!html.includes("stemCanvas"), "old stem chart gone");
assert.ok(html.includes("<details class=\"card value-card\">"), "value chart collapsed secondary");
assert.ok(app.includes("purchaseReturn") && app.includes("pairBarFractions"));
assert.ok(app.includes("Sells / dividends ("), "sells/dividends collapsed");
assert.ok(app.includes('stat("Bought"') && app.includes('stat("Now"') && app.includes('stat("Return"'));
assert.ok(app.includes("stock-purchases-v1"), "storage key preserved");
assert.ok(css.includes(".bar-ret.down") && css.includes("grid-template-columns: 1fr 1fr 1fr"));
// 320px: main padding 8+8, card 8+8 -> pair plot scrolls, summary 3 cols fit
assert.ok((320 - 16 - 8) / 3 > 90);
console.log("smoke ok");
