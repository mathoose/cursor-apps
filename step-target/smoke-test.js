// Smoke test for Steps app — run before shipping any change: node step-target/smoke-test.js
const fs = require("fs"), path = require("path");
const dir = __dirname;
const app = fs.readFileSync(path.join(dir, "app.js"), "utf8");
const css = fs.readFileSync(path.join(dir, "styles.css"), "utf8");
const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
let fails = 0;
function check(name, ok) { console.log((ok ? "PASS " : "FAIL ") + name); if (!ok) fails++; }
check("app.js parses", (() => { try { new Function(app); return true; } catch (e) { console.log(e.message); return false; } })());
check("expanded view has close button", app.includes('id="ovClose"'));
check("expanded view has bottom close button", app.includes('id="ovCloseBottom"'));
check("close buttons wired", app.includes('ovCloseBottom").onclick'));
check("overlay respects safe-area top", css.includes("env(safe-area-inset-top)"));
check("overlay head sticky (close always reachable)", /\.chart-overlay-head\{[^}]*position:sticky/.test(css));
check("second chart removed", !app.includes("renderRemainingChart(report);") || !app.includes("Steps remaining to average"));
check("cog settings present", app.includes('id="ovCog"') && app.includes('id="ovYMin"') && app.includes('id="ovYMax"'));
check("yearly average removed", !app.includes("Yearly average"));
check("run-rate math text present", app.includes("rounded up"));
check("story popup close fixed visible", css.includes(".story-close{position:fixed"));
check("meter start-to-target with current avg", app.includes("startAvg") && app.includes("currentAvg") && html.includes("meterCurrent"));
check("calendar day percent", app.includes("day-pct") && css.includes(".day-pct"));
check("streak trophy/crying in popup", app.includes("green streak") && app.includes("short streak") && html.includes("storyStreak"));
check("index references current app.js", /app\.js\?v=\d+/.test(html));
check("popup date not repeated in result", !app.includes("You got") && !app.includes("beat your goal") && app.includes("dayVersus"));
check("popup compact need line", app.includes('"need / day"') && app.includes("prettyShort"));
check("gauge chips square not pills", app.includes("var bubble = 4;"));
check("popup head one line", html.includes("story-head") && css.includes(".story-head{"));
check("story versus shown", css.includes(".story-versus{display:block"));
check("v27 cache bust", html.includes("app.js?v=27") && html.includes("styles.css?v=27"));
if (fails) { console.error(fails + " smoke test(s) failed"); process.exit(1); }
console.log("All smoke tests passed");
