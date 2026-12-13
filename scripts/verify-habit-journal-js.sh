#!/usr/bin/env bash
# Syntax-check every inline script in habit-journal/index.html.
# A syntax error in any of them blanks the app, and Deploy Pages runs this before upload.
set -euo pipefail
node <<'NODE'
const fs = require("fs");
const html = fs.readFileSync("habit-journal/index.html", "utf8");
const re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
let count = 0;
let match;
while ((match = re.exec(html))) {
  count += 1;
  const code = match[1];
  if (!code.trim()) continue;
  try {
    new Function(code);
  } catch (error) {
    console.error("habit-journal: inline script " + count + " syntax error:", error.message);
    process.exit(1);
  }
}
if (!count) {
  console.error("habit-journal: inline script not found");
  process.exit(1);
}
console.log("habit-journal: JS syntax OK (" + count + " inline scripts)");
NODE
