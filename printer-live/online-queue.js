/* Online shared print queue (Supabase RPC). Pure job/claim logic + tiny client.
   The atomicity lives in Postgres (supabase-queue.sql): claim is one UPDATE
   ... WHERE status='queued', and a partial unique index allows only one
   active (queued/printing) job per plate/catalog part. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PrinterOnlineQueue = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var TARGETS = ["p1p", "u1", "any"];
  function jobKey(job) {
    if (job.plate_id != null) return "plate:" + job.plate_id;
    if (job.catalog_id != null) return "catalog:" + job.catalog_id;
    return "file:" + String(job.file_name || job.title || "").toLowerCase();
  }
  /* Jobs for a whole set: remaining plates only, deduped, already-active skipped. */
  function setJobs(plates, rows, activeJobs, linkedRow) {
    var active = {}; (activeJobs || []).forEach(function (j) { if (j.status === "queued" || j.status === "printing") active[j.job_key || jobKey(j)] = 1; });
    var seen = {}, out = [];
    (plates || []).forEach(function (p) {
      var eff = p.eff || p.status;
      if (eff === "printed" || eff === "printing") return;
      var row = linkedRow ? linkedRow(p, rows || []) : null;
      var job = { plate_id: p.id, catalog_id: row ? row.id : null, project: p.project || "",
        title: p.label || (row && row.title) || "", file_name: p.file_name || (row && row.file_name) || "" };
      job.job_key = jobKey(job);
      if (seen[job.job_key] || active[job.job_key]) return;
      seen[job.job_key] = 1; out.push(job);
    });
    return out;
  }
  function catalogJob(row) {
    var job = { plate_id: null, catalog_id: row.id, project: row.project || "",
      title: row.title || row.file_name || "", file_name: row.file_name || "" };
    job.job_key = jobKey(job); return job;
  }
  function canClaim(job, printer) {
    return !!job && job.status === "queued" && (printer === "p1p" || printer === "u1") &&
      (job.target_printer === printer || job.target_printer === "any");
  }
  /* Pure mirror of the SQL claim, for tests: second claim on same job fails. */
  function claim(jobs, id, printer, nowIso) {
    var job = (jobs || []).filter(function (j) { return String(j.id) === String(id); })[0];
    if (!canClaim(job, printer)) return { status: "conflict", job: job || null };
    job.status = "printing"; job.claimed_by = printer; job.started_at = nowIso || new Date().toISOString();
    return { status: "claimed", job: job };
  }
  /* Reorder queued jobs for one target by permuting their existing seq
     values, so interleaving with other targets (and claim order) is kept.
     Printing jobs are locked: any printing/foreign id rejects the reorder. */
  function reorderJobs(jobs, target, ids) {
    var queued = (jobs || []).filter(function (j) { return j.status === "queued" && j.target_printer === target; })
      .sort(function (a, b) { return a.seq - b.seq; });
    if (!ids || ids.length !== queued.length) return { status: "conflict" };
    var byId = {}; queued.forEach(function (j) { byId[String(j.id)] = j; });
    var ordered = ids.map(function (id) { return byId[String(id)]; });
    if (ordered.some(function (j) { return !j; })) return { status: "conflict" };
    var seqs = queued.map(function (j) { return j.seq; });
    ordered.forEach(function (j, i) { j.seq = seqs[i]; });
    return { status: "ok", jobs: ordered };
  }
  function claimNext(jobs, printer) {
    var next = (jobs || []).filter(function (j) { return canClaim(j, printer); })
      .sort(function (a, b) { return a.seq - b.seq; })[0];
    return next ? claim(jobs, next.id, printer) : { status: "empty" };
  }
  function finish(jobs, id, printer, result) {
    var job = (jobs || []).filter(function (j) { return String(j.id) === String(id); })[0];
    if (!job || job.status !== "printing" || job.claimed_by !== printer) return { status: "conflict", job: job || null };
    job.status = result === "failed" ? "failed" : "printed";
    job.finished_at = new Date().toISOString();
    return { status: "ok", job: job }; /* terminal: job_key free to queue again */
  }

  /* Plain-text + JSON queue export for grokbot (Copy queue button).
     jobs: ordered [{target_printer,status,claimed_by,title,project,file_name,
     plate_id,catalog_id,seq,started_at}]; meta: {online, exportedAt,
     details: {catalogId: {minutes, grams}}}. */
  function buildQueueExport(jobs, meta) {
    meta = meta || {};
    var details = meta.details || {};
    var ordered = (jobs || []).slice().sort(function (a, b) {
      var rank = function (j) { return j.status === "printing" ? 0 : 1; };
      return rank(a) - rank(b) || (a.seq || 0) - (b.seq || 0);
    });
    var counters = {};
    var entries = ordered.map(function (j) {
      var key = j.status === "printing" ? (j.claimed_by || j.target_printer) : j.target_printer;
      counters[key] = (counters[key] || 0) + 1;
      var d = j.catalog_id != null ? details[String(j.catalog_id)] || {} : {};
      return {
        printer: key, position: counters[key], status: j.status,
        claimed_by: j.claimed_by || null, target_printer: j.target_printer,
        title: j.title || "", project: j.project || "", file_name: j.file_name || "",
        plate_id: j.plate_id != null ? j.plate_id : null,
        catalog_id: j.catalog_id != null ? j.catalog_id : null,
        job_id: j.id || null, seq: j.seq != null ? j.seq : null,
        started_at: j.started_at || null,
        est_minutes: d.minutes != null ? d.minutes : null,
        filament_g: d.grams != null ? d.grams : null
      };
    });
    var payload = {
      exported_at: meta.exportedAt || new Date().toISOString(),
      source: meta.online ? "online (Supabase print_queue)" : "LOCAL phone-only queue — grokbot cannot see this online",
      online: !!meta.online,
      protocol: "Claim before starting: queue_claim/queue_claim_next, only start on status=claimed; finish with queue_finish printed/failed. See printer-live/QUEUE.md",
      queue_md: "printer-live/QUEUE.md",
      jobs: entries
    };
    var lines = [
      "Printer queue for grokbot — " + payload.exported_at,
      "Source: " + payload.source,
      "Protocol: claim before starting (queue_claim / queue_claim_next); only start if claimed. Finish: queue_finish printed/failed. Full protocol: printer-live/QUEUE.md",
      ""
    ];
    if (!entries.length) lines.push("(queue empty)");
    entries.forEach(function (e) {
      lines.push(e.printer.toUpperCase() + " #" + e.position + " [" + e.status +
        (e.claimed_by ? " by " + e.claimed_by : "") + "] " + (e.title || e.file_name || "Untitled") +
        (e.project ? " · " + e.project : "") +
        (e.file_name ? " · " + e.file_name : "") +
        (e.plate_id != null ? " · plate " + e.plate_id : "") +
        (e.est_minutes != null ? " · " + e.est_minutes + " min" : "") +
        (e.filament_g != null ? " · " + e.filament_g + " g" : ""));
    });
    lines.push("", "--- JSON ---", JSON.stringify(payload, null, 1));
    return { text: lines.join("\n"), payload: payload };
  }
  function client(baseUrl, anonKey, fetchFn) {
    var f = fetchFn || (typeof fetch !== "undefined" ? fetch : null);
    function rpc(name, args) {
      if (!f) return Promise.reject(new Error("no fetch"));
      return f(baseUrl + "/rest/v1/rpc/" + name, { method: "POST",
        headers: { apikey: anonKey, Authorization: "Bearer " + anonKey, "Content-Type": "application/json" },
        body: JSON.stringify(args || {}) }).then(function (r) {
        return r.text().then(function (t) {
          var data = null; try { data = t ? JSON.parse(t) : null; } catch (e) {}
          if (!r.ok) { var err = new Error("queue RPC " + name + " HTTP " + r.status); err.status = r.status; err.data = data; throw err; }
          return data;
        });
      });
    }
    return {
      list: function () { return rpc("queue_list", {}); },
      add: function (jobs, target) { return rpc("queue_add", { p_jobs: jobs, p_target: target }); },
      claim: function (id, printer) { return rpc("queue_claim", { p_id: id, p_printer: printer }); },
      claimNext: function (printer) { return rpc("queue_claim_next", { p_printer: printer }); },
      finish: function (id, printer, result) { return rpc("queue_finish", { p_id: id, p_printer: printer, p_result: result }); },
      cancel: function (id) { return rpc("queue_cancel", { p_id: id }); },
      move: function (id, dir) { return rpc("queue_move", { p_id: id, p_dir: dir }); },
      reorder: function (target, ids) { return rpc("queue_reorder", { p_target: target, p_ids: ids }); }
    };
  }
  return { TARGETS: TARGETS, jobKey: jobKey, setJobs: setJobs, catalogJob: catalogJob,
    canClaim: canClaim, claim: claim, claimNext: claimNext, reorderJobs: reorderJobs, buildQueueExport: buildQueueExport, finish: finish, client: client };
});
