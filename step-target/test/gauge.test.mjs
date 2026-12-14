import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");

// Extract the real gauge functions and run them with a stub host.
const slice = app.slice(app.indexOf("function gaugeScale"), app.indexOf("function streakText"));
const els = { gauge: { innerHTML: "" } };
const formatSteps = (n) => Math.round(n).toLocaleString("en-US");
const renderGauge = new Function("els", "formatSteps", slice + "; return renderGauge;")(els, formatSteps);

function rects(html) {
  return [...html.matchAll(/<rect([^>]*)>/g)].map((m) => {
    const a = m[1];
    const get = (k) => parseFloat(a.match(new RegExp(k + '="([\\d.-]+)"'))[1]);
    return { attrs: a, x: get("x"), y: get("y"), w: get("width"), h: get("height") };
  });
}
const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

const cases = [
  [56097, 37553, "149%"], // screenshot: beat, needle maxed
  [30000, 37553, "80%"],  // short: target at right end
  [37177, 37553, "99%"],  // short, needle beside target label
  [37553, 37553, "100%"], // exact
  [112659, 37553, "300%"],// huge beat: target left of center
  [375530, 37553, "1000%"],// target near start end
  [1000, 37553, "3%"],    // far short
];
for (const [steps, goal, pct] of cases) {
  renderGauge(steps, goal);
  const html = els.gauge.innerHTML;
  assert.match(html, /data-target-tick="core"[^>]*stroke="#111" stroke-width="3.5"/, "thin target tick " + pct);
  assert.match(html, /data-target-tick="halo"[^>]*stroke-width="7"/, "thin target halo " + pct);
  assert.match(html, /data-target-connector="1"[^>]*stroke-width="1.5"/, "thin label connector " + pct);
  assert.match(html, /data-target-dot="1"[^>]*r="5"[^>]*stroke-width="1.5"/, "target dot " + pct);
  assert.ok(html.includes("🎯 37,553"), "attached target label " + pct);
  assert.ok(html.includes(">" + pct + "<") || html.includes(pct), "percent chip " + pct);
  const rs = rects(html);
  const target = rs.find((r) => r.attrs.includes("data-target-label"));
  assert.ok(target, "target rect " + pct);
  assert.ok(target.x >= 0 && target.x + target.w <= 460, `target label inside viewBox ${pct}: ${target.x}..${target.x + target.w}`);
  // 320/390px: viewBox scales down, so inside-460 means no clip either width.
  for (const r of rs) if (r !== target) assert.ok(!overlap(target, r), `target label overlaps % chip ${pct}`);
}

// Streak fire/ice tiers (cap 3), icon next to the streak line.
const streakSlice = app.slice(app.indexOf("function streakText"), app.indexOf("function renderStory"));
function streak(days, goal) {
  const state = { days };
  const C = {
    storyFor: () => ({ goal }),
    parseISO: (iso) => new Date(iso + "T12:00:00"),
    addDays: (d, n) => new Date(d.getTime() + n * 864e5),
    formatISO: (d) => d.toISOString().slice(0, 10),
  };
  const activeInput = () => ({});
  return new Function("state", "C", "activeInput", streakSlice + "; return streakText;")(state, C, activeInput);
}
const week = {};
for (let i = 6; i <= 12; i++) week["2026-12-" + String(i).padStart(2, "0")] = 40000;
assert.equal(streak(week, 37553)("2026-12-12"), "🔥🔥 7d green streak");
const two = { "2026-12-11": 40000, "2026-12-12": 40000 };
assert.equal(streak(two, 37553)("2026-12-12"), "🔥 2d green streak");
const short = { "2026-12-10": 1000, "2026-12-11": 1000, "2026-12-12": 1000 };
assert.equal(streak(short, 37553)("2026-12-12"), "🧊 3d short streak");
console.log("steps gauge ok");
