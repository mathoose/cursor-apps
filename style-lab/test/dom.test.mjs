// Boot smoke: load Style Lab against a real Chrome DOM host.
import { spawn } from "node:child_process";
import assert from "node:assert";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const chrome = process.env.CHROME || "/usr/bin/google-chrome";

function contentType(file) {
  if (file.endsWith(".html")) return "text/html";
  if (file.endsWith(".css")) return "text/css";
  if (file.endsWith(".js")) return "text/javascript";
  if (file.endsWith(".json")) return "application/json";
  if (file.endsWith(".svg")) return "image/svg+xml";
  if (file.endsWith(".png")) return "image/png";
  return "text/plain";
}

const server = http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || "/").split("?")[0]);
  let file = path.join(root, url === "/" ? "index.html" : url.replace(/^\//, ""));
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
  if (!file.startsWith(root) || !fs.existsSync(file)) {
    res.writeHead(404);
    res.end("missing");
    return;
  }
  res.writeHead(200, { "content-type": contentType(file) });
  res.end(fs.readFileSync(file));
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;
const target = `http://127.0.0.1:${port}/style-lab/`;

const dumped = await new Promise((resolve, reject) => {
  const child = spawn(chrome, [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    "--window-size=390,844",
    "--virtual-time-budget=4000",
    "--dump-dom",
    target
  ], { stdio: ["ignore", "pipe", "pipe"] });
  let out = "", err = "";
  child.stdout.on("data", (d) => { out += d; });
  child.stderr.on("data", (d) => { err += d; });
  child.on("error", reject);
  child.on("close", (code) => code === 0 ? resolve(out) : reject(new Error(err || ("chrome exit " + code))));
});

server.close();

assert.ok(dumped.includes("Style Lab"), "header rendered");
assert.ok(dumped.includes("Jot · Board") || dumped.includes("Post-its"), "jot preview rendered");
assert.ok(dumped.includes("My comments · 0 · 0"), "fresh load has zero comments and hearts");
assert.ok(!dumped.includes("This calendar sucks"), "old comments did not leak");
assert.ok(dumped.includes('id="boot-fallback"') && dumped.includes("hidden"), "boot fallback hidden after boot");
console.log("style-lab v30 dom boot ok");
