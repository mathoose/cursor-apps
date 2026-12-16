import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const OQ = require("../online-queue.js");
const Q = require("../queue.js");
const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");

// Online reorder: seq permutation within target, other targets untouched
const jobs = [
  { id: "a", status: "queued", target_printer: "p1p", seq: 10 },
  { id: "x", status: "queued", target_printer: "u1", seq: 15 },
  { id: "b", status: "queued", target_printer: "p1p", seq: 20 },
  { id: "c", status: "queued", target_printer: "p1p", seq: 30 },
  { id: "p", status: "printing", target_printer: "p1p", claimed_by: "p1p", seq: 5 },
];
assert.equal(OQ.reorderJobs(jobs, "p1p", ["c", "a", "b"]).status, "ok");
const bySeq = jobs.filter(j => j.target_printer === "p1p" && j.status === "queued")
  .sort((m, n) => m.seq - n.seq).map(j => j.id);
assert.deepEqual(bySeq, ["c", "a", "b"], "new order by seq");
assert.equal(jobs.find(j => j.id === "x").seq, 15, "other target seq untouched");
assert.equal(jobs.find(j => j.id === "p").seq, 5, "printing job locked");
// claim_next respects reordered seq
assert.equal(OQ.claimNext(jobs, "p1p").job.id, "c", "claim_next takes reordered head");
assert.equal(jobs.find(j => j.id === "c").status, "printing");
// Locked / foreign / incomplete lists rejected, nothing changes
const before = jobs.map(j => j.seq).join(",");
assert.equal(OQ.reorderJobs(jobs, "p1p", ["a"]).status, "conflict", "incomplete list");
assert.equal(OQ.reorderJobs(jobs, "p1p", ["a", "b", "p"]).status, "conflict", "printing id rejected");
assert.equal(OQ.reorderJobs(jobs, "p1p", ["a", "b", "x"]).status, "conflict", "foreign target rejected");
assert.equal(jobs.map(j => j.seq).join(","), before, "conflict changes nothing");
// Any-target reorder + claim from either printer follows order
const anyJobs = [
  { id: "1", status: "queued", target_printer: "any", seq: 1 },
  { id: "2", status: "queued", target_printer: "any", seq: 2 },
];
OQ.reorderJobs(anyJobs, "any", ["2", "1"]);
assert.equal(OQ.claimNext(anyJobs, "u1").job.id, "2");

// Local fallback reorder + up/down
const q = Q.empty();
["a", "b", "c"].forEach(id => Q.assign(q, id, "u1"));
Q.reorder(q, "u1", ["c", "b", "a"]);
assert.deepEqual(q.u1.map(x => x.id), ["c", "b", "a"], "local reorder persists in queue shape");
Q.move(q, "a", -1); assert.deepEqual(q.u1.map(x => x.id), ["c", "a", "b"], "up fallback");
Q.move(q, "c", 1); assert.deepEqual(q.u1.map(x => x.id), ["a", "c", "b"], "down fallback");
Q.reorder(q, "u1", ["a"]); assert.deepEqual(q.u1.map(x => x.id), ["a", "c", "b"], "bad local reorder no-op");

// SQL: queue_reorder permutes seq, queued-only, grants; claim_next by seq
const sql = read("supabase-queue.sql");
assert.match(sql, /function public\.queue_reorder\(p_target text, p_ids uuid\[\]\)/);
assert.match(sql, /queue_reorder[\s\S]*status='queued'[\s\S]*target_printer=p_target for update/);
assert.match(sql, /array_agg\(seq order by seq\)/, "seq permutation");
assert.match(sql, /grant execute on function public\.queue_reorder\(text,uuid\[\]\) to anon/);
assert.match(sql, /queue_claim_next[\s\S]*order by seq/, "claim_next respects seq order");

// UI wiring: drag handles, placeholder, up/down both modes, printing locked
const ready = read("ready.js"), css = read("styles.css"), md = read("QUEUE.md");
for (const s of ["data-oq-drag", "data-q-drag", "data-oq-down", "data-q-down",
                 "live-q-placeholder", "queue_reorder", "commitReorder", "Printing — locked"])
  assert.ok(ready.includes(s), "ready.js has " + s);
assert.match(css, /\.live-q-handle\{[^}]*touch-action:none/, "handle drags without scrolling");
assert.match(css, /\.live-q-placeholder\{/, "live placeholder styled");
assert.match(md, /queue_reorder/, "protocol documents reorder");
console.log("reorder ok");

// Copy queue for grokbot: plain text + JSON, ordered, protocol included
const exp = OQ.buildQueueExport([
  { id: "j2", seq: 20, status: "queued", target_printer: "p1p", title: "Plate 6", project: "tv-drawer", file_name: "p6.3mf", plate_id: 6, catalog_id: 106 },
  { id: "j1", seq: 10, status: "printing", target_printer: "any", claimed_by: "u1", title: "Plate 3", project: "tv-drawer", file_name: "p3.3mf", plate_id: 3, catalog_id: 103, started_at: "2026-12-16T05:00:00Z" },
  { id: "j3", seq: 15, status: "queued", target_printer: "p1p", title: "Plate 5", project: "tv-drawer", file_name: "p5.3mf", plate_id: 5, catalog_id: 105 },
], { online: true, exportedAt: "2026-12-16T05:30:00.000Z",
     details: { "103": { minutes: 64, grams: 37.1 }, "105": { minutes: 51, grams: 30.6 }, "106": { minutes: 52, grams: 31 } } });
assert.match(exp.text, /Printer queue for grokbot — 2026-12-16T05:30:00/);
assert.match(exp.text, /Source: online \(Supabase print_queue\)/);
assert.match(exp.text, /claim before starting/i);
assert.match(exp.text, /printer-live\/QUEUE\.md/);
assert.ok(exp.text.indexOf("U1 #1 [printing by u1] Plate 3") < exp.text.indexOf("P1P #1 [queued] Plate 5"), "printing first, then seq order");
assert.ok(exp.text.indexOf("Plate 5") < exp.text.indexOf("Plate 6"), "queued in seq order");
assert.match(exp.text, /p5\.3mf · plate 5 · 51 min · 30\.6 g/);
const payload = JSON.parse(exp.text.split("--- JSON ---")[1]);
assert.equal(payload.online, true);
assert.deepEqual(payload.jobs.map(j => j.title), ["Plate 3", "Plate 5", "Plate 6"]);
assert.equal(payload.jobs[0].claimed_by, "u1");
assert.equal(payload.jobs[1].position, 1);
assert.equal(payload.queue_md, "printer-live/QUEUE.md");
const local = OQ.buildQueueExport([], { online: false, exportedAt: "2026-12-16T05:30:00.000Z" });
assert.match(local.text, /LOCAL phone-only queue — grokbot cannot see this online/);
assert.match(local.text, /\(queue empty\)/);
assert.ok(read("ready.js").includes("data-copy-queue"), "copy button rendered");
assert.ok(read("ready.js").includes("navigator.clipboard.writeText"), "clipboard path");
assert.ok(read("ready.js").includes("navigator.share"), "share fallback");
assert.ok(read("ready.js").includes("printer-queue-for-grokbot.txt"), "download fallback");
console.log("copy-queue ok");
