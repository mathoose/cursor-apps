import {readFileSync} from "fs"; import assert from "assert";
const app=readFileSync(new URL("../app.js",import.meta.url),"utf8");
const css=readFileSync(new URL("../styles.css",import.meta.url),"utf8");
const idx=readFileSync(new URL("../index.html",import.meta.url),"utf8");
// mini card: tiny pin, no description
const mini=app.slice(app.indexOf('addCard("plot:"'),app.indexOf('addCard("plot:"')+700);
assert(mini.includes('class="pin-ic"'),"pin icon span");
assert(!mini.includes("CHART_LABEL"),"no description on mini card");
assert(!mini.includes('class="s"'),"no meta span on mini card");
assert(/\.pin-ic\{[^}]*font-size:9px/.test(css),"pin much smaller (9px)");
// expanded keeps description
assert(app.includes("function plotDesc(plot)"),"plotDesc helper");
assert(app.includes('class="plot-desc"'),"expanded description");
assert(/Stacked bars|CHART_LABEL\[plot\.chart\]/.test(app),"desc uses chart label");
// mini plot y labels in dedicated gutter (v18), never over points
assert(app.includes("var padL = mini ? 30 : 38;"),"y gutter mini/expanded");
assert(app.includes('mini ? "none" : "xMidYMid meet"'),"mini svg stretches full width");
assert(app.includes("if (!mini || f > 0)"),"mini max/mid gutter labels");
assert(!app.includes('class="y-lab'),"no overlay y labels");
assert(/\.mini-tile svg\.chart\{width:100%\}/.test(css),"mini chart 100%");
assert(/\.mini-tile \.chart-legend\{[^}]*font-size:9px/.test(css),"tight legend");
// gaps -80%: 4px -> 0.8px, tighter padding, arrange units intact
assert(/\.bento\{gap:\.8px\}/.test(css),"bento gap .8px = -80% of 4px");
assert(/\.bento \.tile\{padding:2px\}/.test(css),"card padding 2px");
assert(css.includes("grid-auto-rows:96px"),"arrange unit rows intact");
assert(app.includes("arrangeActsHtml"),"arrange controls intact");
// version alignment
assert(idx.includes("habits-2-v20")&&idx.includes("styles.css?v=20")&&idx.includes("app.js?v=20"),"v20 aligned");
console.log("bento-tight ok");
// v20 expanded full sheet + bright chips/meta
import fs2 from "node:fs";
const css2 = fs2.readFileSync(new URL("../styles.css", import.meta.url), "utf8");
assert.ok(css2.includes(".chart-expand-panel{width:100%;max-width:none;height:100dvh"), "full-height sheet");
assert.ok(css2.includes(".chart-chip{color:var(--ink)}"), "bright chip text");
console.log("habits-2 v20 sheet ok");
