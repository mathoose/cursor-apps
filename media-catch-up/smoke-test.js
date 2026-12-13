"use strict";

var fs = require("fs");
var path = require("path");
var dir = __dirname;
var html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
var css = fs.readFileSync(path.join(dir, "styles.css"), "utf8");
var js = fs.readFileSync(path.join(dir, "app.js"), "utf8");
var apps = fs.readFileSync(path.join(dir, "../apps.json"), "utf8");
var versions = fs.readFileSync(path.join(dir, "../versions.json"), "utf8");
var backup = fs.readFileSync(path.join(dir, "../apps-backup.js"), "utf8");
var fail = 0;

function check(name, ok) {
  console.log((ok ? "PASS " : "FAIL ") + name);
  if (!ok) fail += 1;
}

check("png icon linked", html.includes('rel="apple-touch-icon" href="app-icon.png"') && fs.existsSync(path.join(dir, "app-icon.png")));
check("back to apps", html.includes('class="apps-home-back"') && html.includes("apps-shell.js"));
check("tight rows", css.includes("min-height: var(--row)") && css.includes("--row: 30px") && css.includes("padding: 1px 4px"));
check("square corners", !/border-radius:\s*(999|1[2-9]px|[2-9]\dpx|50%)/.test(css));
check("watching and done colors", css.includes("--watch:") && css.includes("--done:") && js.includes("is-watching") && js.includes("is-done"));
check("plain youtube links", js.includes("data-act=\"watch\"") && html.includes("logic.js"));
check("note, archive, next", html.includes("note-dialog") && js.includes('data-act="archive"') && js.includes("next-up"));
check("listed and versioned", apps.includes('"media-catch-up"') && versions.includes('"media-catch-up"') && backup.includes("media-catch-up-v1"));
check("export import", js.includes("Export JSON") && js.includes("isUnifiedBackup"));

if (fail) process.exit(1);
console.log("All smoke tests passed");
