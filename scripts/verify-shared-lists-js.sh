#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
node --check "$ROOT/shared-lists/logic.js"
node --check "$ROOT/shared-lists/app.js"
# shared-lists/package.json is "type": "module" for server.mjs. The logic
# test is CommonJS, so load it as CommonJS instead of as an ES module.
SHARED_LISTS_DIR="$ROOT/shared-lists" node <<'EOF'
const fs = require("fs");
const path = require("path");
const Module = require("module");
const dir = process.env.SHARED_LISTS_DIR;
function loadCjs(filename) {
  const code = fs.readFileSync(filename, "utf8");
  const m = new Module(filename);
  m.filename = filename;
  m.paths = Module._nodeModulePaths(path.dirname(filename));
  m._compile(code, filename);
  require.cache[filename] = m;
  return m.exports;
}
const logicPath = path.join(dir, "logic.js");
const testPath = path.join(dir, "logic.test.js");
loadCjs(logicPath);
const original = Module.prototype.require;
Module.prototype.require = function (id) {
  const resolved = path.resolve(path.dirname(this.filename || dir), id);
  if (require.cache[resolved]) return require.cache[resolved].exports;
  return original.apply(this, arguments);
};
loadCjs(testPath);
EOF
echo "shared-lists JS ok"
