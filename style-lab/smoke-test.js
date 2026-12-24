const fs = require("fs"), path = require("path");
const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
const css = fs.readFileSync(path.join(__dirname, "styles.css"), "utf8");
const preview = fs.readFileSync(path.join(__dirname, "preview-layouts.js"), "utf8");
let f = 0;
function c(n, x) { console.log((x ? "PASS " : "FAIL ") + n); if (!x) f++; }
c("index loads", html.length > 1000);
c("build v28", html.includes("style-lab-v28"));
c("layout switcher", html.includes('id="previewLayoutPicker"') && html.includes('id="labLayoutPicker"'));
c("preview layouts script", html.includes("preview-layouts.js"));
c("reference layouts", ["eloyb", "refero", "mobbin", "awwwards", "cosmos", "fps"].every(function (id) { return preview.includes('id: "' + id + '"'); }));
c("lab layouts kept", ["scroll", "tabs", "thin", "bento", "magazine", "calendar"].every(function (id) { return preview.includes('id: "' + id + '"'); }));
c("square chips", css.includes(".layout-chip{") && css.includes("border-radius:3px"));
c("no pill layout chips", !/\.layout-chip\{[^}]*999px/.test(css));
if (f) process.exit(1);
console.log("All smoke tests passed");
