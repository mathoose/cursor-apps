import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const Logic = require("../jog.js");
const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const html = read("index.html");
const css = read("styles.css");
const app = read("app.js");
const jog = read("jog.js");

assert.equal(Logic.DEFAULT_STEP, 5);
assert.equal(Logic.DEFAULT_FEED, 600);
assert.equal(Logic.POLL_MS, 400);
assert.equal(Logic.TIMEOUT_MS, 20000);
assert.deepEqual(Logic.STEPS, [1, 5, 10, 25]);

assert.equal(Logic.isLockedState("RUNNING"), true);
assert.equal(Logic.isLockedState("PREPARE"), true);
assert.equal(Logic.isLockedState("printing"), true);
assert.equal(Logic.isLockedState("finish"), false);
assert.equal(Logic.isLockedState("idle"), false);

assert.deepEqual(Logic.moveDelta("x-", 5), { dx: -5, dy: 0, dz: 0 });
assert.deepEqual(Logic.moveDelta("x+", 10), { dx: 10, dy: 0, dz: 0 });
assert.deepEqual(Logic.moveDelta("y+", 1), { dx: 0, dy: 1, dz: 0 });
assert.deepEqual(Logic.moveDelta("y-", 25), { dx: 0, dy: -25, dz: 0 });
assert.deepEqual(Logic.moveDelta("z+", 5), { dx: 0, dy: 0, dz: 5 });
assert.deepEqual(Logic.moveDelta("z-", 5), { dx: 0, dy: 0, dz: -5 });
assert.deepEqual(Logic.moveDelta("x+", 7), { dx: 5, dy: 0, dz: 0 }, "unknown step falls back to 5 mm");

const move = Logic.commandPayload("move", { dx: -5, dy: 0, dz: 0, feedrate: 600 });
assert.deepEqual(move, { printer: "p1p", action: "move", dx: -5, dy: 0, dz: 0, feedrate: 600, status: "queued" });
assert.equal(Logic.commandPayload("move", { dx: 80, feedrate: 1200 }).dx, 50);
assert.equal(Logic.commandPayload("home_xy", { dx: 5, feedrate: 900 }).feedrate, 600);
assert.equal(Logic.commandPayload("snapshot", { feedrate: 1200 }).action, "snapshot");
assert.equal(Logic.commandPayload("snapshot", { printer: "u1" }).printer, "u1");
assert.equal(Logic.commandPayload("stop").status, "queued");
assert.equal(Logic.wantsPhotoRefresh("move"), true);
assert.equal(Logic.wantsPhotoRefresh("home_xy"), true);
assert.equal(Logic.wantsPhotoRefresh("home_all"), true);
assert.equal(Logic.wantsPhotoRefresh("snapshot"), true);
assert.equal(Logic.wantsPhotoRefresh("stop"), false);

assert.equal(Logic.cacheBust("https://example.com/p1p.jpg", 9), "https://example.com/p1p.jpg?t=9");
assert.equal(Logic.cacheBust("https://example.com/p1p.jpg?x=1", 9), "https://example.com/p1p.jpg?x=1&t=9");
assert.equal(Logic.cacheBust("https://example.com/p1p.jpg?t=1", 9), "https://example.com/p1p.jpg?t=9");
assert.equal(Logic.cacheBust("http://example.com/p1p.jpg", 9), "");
assert.equal(Logic.isTerminal("done"), true);
assert.equal(Logic.isTerminal("queued"), false);
assert.deepEqual(Logic.lastThree("nope"), []);
assert.equal(Logic.lastThree([{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }]).length, 3);
assert.match(Logic.commandLine({ action: "move", dx: -5, status: "done" }), /move · -5X · done/);

assert.match(html, /id="p1p-jog"/);
assert.match(html, /jog\.js\?v=49/);
assert.match(app, /data-p1p-jog/);
assert.match(app, /data-live-refresh/);
assert.match(app, /applyLivePhoto/);
assert.match(app, /new window\.URL/);
assert.doesNotMatch(app, /var URL = /);
assert.doesNotMatch(jog, /var URL = /);
assert.match(app, /printer: id/);
assert.match(app, /id !== "p1p"/);
assert.match(jog, /P1P is printing — manual jog locked/);
assert.match(jog, /Mac bridge offline \/ timed out/);
assert.match(jog, /Refreshing photo/);
assert.match(jog, /applyLivePhoto\("p1p"/);
assert.match(jog, /\.eq\("printer", "p1p"\)/);
assert.match(jog, /Bed Down \(\+Z\)/);
assert.match(jog, /Bed Up \(−Z\)/);
assert.match(jog, /data-jog-stop/);
assert.match(jog, /action !== "stop" && ui.busy/);
assert.match(css, /\.jog-btn\{[^}]*border-radius:4px/);
assert.match(css, /\.live-refresh\{[^}]*border-radius:4px/);
assert.match(css, /\.jog-stop\{/);
assert.doesNotMatch(css, /\.jog-[^{]*\{[^}]*border-radius:999px/);
assert.doesNotMatch(css, /\.jog-[^{]*\{[^}]*border-radius:50%/);
assert.doesNotMatch(css, /\.live-refresh\{[^}]*border-radius:999px/);
assert.doesNotMatch(css, /\.live-refresh\{[^}]*border-radius:50%/);

console.log("jog ok");
