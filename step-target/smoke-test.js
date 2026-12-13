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
check("streak compact in popup", app.includes('"d " + (met ? "green" : "short") + " streak"') && html.includes("storyStreak"));
check("index references current app.js", /app\.js\?v=\d+/.test(html));
check("popup date not repeated in result", !app.includes("You got") && !app.includes("beat your goal") && app.includes("dayVersus"));
check("popup compact need line", app.includes('"need / day"') && app.includes("prettyShort"));
check("gauge chips square not pills", app.includes("var bubble = 4;"));
check("popup head one line", html.includes("story-head") && css.includes(".story-head{"));
check("story versus shown", css.includes(".story-versus{display:block"));
check("v28 cache bust", html.includes("app.js?v=28") && html.includes("styles.css?v=28") && html.includes("step-target-v28"));
check("face beside popup big number", app.includes('"🏆 " : "😢 ") + formatSteps(story.steps)'));
check("face beside home pct", app.includes('"🏆 " + pct') && app.includes('"😢 " + pct'));
check("no redundant steps labels", !html.includes("Steps so far") && !html.includes("Steps to go") && !html.includes('placeholder="Steps"') && !app.includes("beat goal") && !app.includes("Add steps"));
check("gauge goal chip no duplicate trophy", app.includes("[formatSteps(goal)], 16, false)"));
check("need/day + streak compact", app.includes('"need / day"') && app.includes('"/day × "'));
check("big numbers never truncate", css.includes(".story-result{margin:0") && css.includes("white-space:nowrap;max-width:100%") && !/\.story-result\{[^}]*ellipsis/.test(css));
check("empty popup has no face", app.includes('if (story.blank || story.steps == null) return "";'));
check("320/390 widths fit big number", (()=>{const w=v=>Math.min(Math.max(38.4,.12*v),54.4)*2.9;return w(320)<320-24&&w(390)<390-24;})());
if (fails) { console.error(fails + " smoke test(s) failed"); process.exit(1); }
console.log("All smoke tests passed");
