import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const OQ = require("../online-queue.js");
const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");

// Add whole set: remaining only, deduped, already-active skipped (TV drawer shape)
const plates = [
  { id: 1, project: "tv-drawer", label: "Plate 1", status: "printed", file_name: "p1.3mf" },
  { id: 2, project: "tv-drawer", label: "Plate 2", status: "printing", file_name: "p2.3mf" },
  { id: 3, project: "tv-drawer", label: "Plate 3", status: "remaining", file_name: "p3.3mf" },
  { id: 4, project: "tv-drawer", label: "Plate 4", status: "remaining", file_name: "p4.3mf" },
  { id: 4, project: "tv-drawer", label: "Plate 4 dup", status: "remaining", file_name: "p4.3mf" },
  { id: 5, project: "tv-drawer", label: "Plate 5", status: "remaining", file_name: "p5.3mf" },
];
const rows = [{ id: 103, file_name: "p3.3mf" }, { id: 104, file_name: "p4.3mf" }];
const linked = (p, rs) => rs.find(r => r.file_name === p.file_name) || null;
const active = [{ job_key: "plate:5", status: "queued" }];
const jobs = OQ.setJobs(plates, rows, active, linked);
assert.deepEqual(jobs.map(j => j.job_key), ["plate:3", "plate:4"], "set = remaining, deduped, active skipped");
assert.equal(jobs[0].catalog_id, 103, "linked catalog row carried");

// Claim conflict: both printers race the same 'any' job, exactly one wins
const q = jobs.map((j, i) => ({ ...j, id: "job" + i, status: "queued", target_printer: "any" }));
assert.equal(OQ.claim(q, "job0", "p1p").status, "claimed");
assert.equal(q[0].claimed_by, "p1p"); assert.ok(q[0].started_at);
const loser = OQ.claim(q, "job0", "u1");
assert.equal(loser.status, "conflict", "second printer cannot claim same part");
assert.equal(loser.job.claimed_by, "p1p", "conflict names claimer");
// Target respected
q[1].target_printer = "u1";
assert.equal(OQ.claim(q, "job1", "p1p").status, "conflict");
assert.equal(OQ.claim(q, "job1", "u1").status, "claimed");
// Finish: only claimer; failed releases for re-queue
assert.equal(OQ.finish(q, "job1", "p1p", "printed").status, "conflict");
assert.equal(OQ.finish(q, "job1", "u1", "failed").status, "ok");
assert.equal(OQ.setJobs([plates[3]], rows, q, linked).length, 1, "failed part can be queued again");
assert.equal(OQ.finish(q, "job0", "p1p", "printed").status, "ok");

// SQL guarantees: partial unique index + atomic claim + grants
const sql = read("supabase-queue.sql");
assert.match(sql, /unique index[^;]*job_key[^;]*where status in \('queued','printing'\)/s, "one active job per part");
assert.match(sql, /update public\.print_queue\s+set status='printing'[^;]*where id=p_id and status='queued'/s, "atomic claim");
assert.match(sql, /for update skip locked/, "claim_next race-safe");
assert.match(sql, /queue_finish[\s\S]*claimed_by=p_printer/, "only claimer finishes");
assert.match(sql, /enable row level security/);
// App + protocol wiring
const ready = read("ready.js"), html = read("index.html"), md = read("QUEUE.md");
assert.match(ready, /queue_list|OQ\.client|\.list\(\)/, "app polls online queue");
assert.match(ready, /NOT online/, "local fallback labeled not online");
assert.doesNotMatch(ready, /Add set to queue|Add to queue/, "v29: queue buttons only"); assert.match(ready, /data-q-assign/, "queue controls");
assert.match(html, /online-queue\.js\?v=29/);
assert.match(md, /Only start the print if/, "grokbot claim-first protocol");
console.log("online-queue ok");
