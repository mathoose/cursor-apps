/* Per-project plate tracker (Ready tab). Data: Supabase table project_plates (public read).
   Writes: Edge Function plate-status. The page can only toggle printed/remaining; bots set the rest.
   Pure helpers live here so they can be unit-tested in node. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PrinterPlates = factory();
})(typeof window !== "undefined" ? window : this, function () {
  "use strict";

  /* Same normalisation as the plate-status Edge Function: strip folders + extension, lowercase, non-alphanumerics -> _ */
  function normFile(s) {
    return String(s == null ? "" : s).split(/[\\/]/).pop().replace(/\.(gcode\.3mf|3mf|gcode)$/i, "")
      .toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function safeUrl(url) { var s = String(url || "").trim(); return /^https:\/\//i.test(s) ? s : ""; }
  function fmtTime(min) {
    min = Math.round(Number(min) || 0);
    if (!min) return "";
    return min >= 60 ? Math.floor(min / 60) + "h" + (min % 60 ? String(min % 60).padStart(2, "0") : "") : min + "m";
  }
  function byProject(plates) {
    var out = {};
    (plates || []).forEach(function (p) { (out[p.project] = out[p.project] || []).push(p); });
    Object.keys(out).forEach(function (k) {
      out[k].sort(function (a, b) { return (Number(a.position) - Number(b.position)) || (Number(a.id) - Number(b.id)); });
    });
    return out;
  }
  function printerOk(plate, printer) { return !printer || plate.printer === "any" || plate.printer === printer || !plate.printer; }
  /* live = [{printer, file, state}] (printer_latest rows). A running job whose file matches a plate's file shows that
     plate as "printing" (first remaining one only, so "2 per drawer" files do not light up twice). Stored status wins. */
  function isRunning(state) { return /run|print|prepar|pause|heat|level/i.test(String(state || "")) && !/finish|idle|complete|done|fail|cancel|stop/i.test(String(state || "")); }
  function decorate(plates, live) {
    var claimed = {};
    (plates || []).forEach(function (p) { if (p.status === "printing" && p.file_name) claimed[normFile(p.file_name) + "|" + (p.printer || "")] = 1; });
    return (plates || []).map(function (p) {
      var eff = p.status, auto = false;
      if (p.status === "remaining" && p.file_name) {
        var n = normFile(p.file_name);
        var hit = (live || []).some(function (l) { return l && l.file && isRunning(l.state) && normFile(l.file) === n && printerOk(p, l.printer); });
        var k = n + "|" + (p.printer || "");
        if (hit && !claimed[k]) { eff = "printing"; auto = true; claimed[k] = 1; }
      }
      return Object.assign({}, p, { eff: eff, auto: auto });
    });
  }
  function progress(decorated) {
    var total = decorated.length, done = 0, printing = 0;
    decorated.forEach(function (p) { if (p.eff === "printed") done++; else if (p.eff === "printing") printing++; });
    return { total: total, done: done, printing: printing, remaining: total - done - printing,
      text: done + " of " + total + " printed", pct: total ? Math.round(done * 100 / total) : 0 };
  }
  function linkedRow(plate, rows) {
    if (!plate.file_name) return null;
    var n = normFile(plate.file_name);
    var hits = (rows || []).filter(function (r) { return normFile(r.file_name) === n && printerOk(plate, r.printer === "any" ? "" : r.printer); });
    return hits[0] || null;
  }
  function nextStatus(eff) { return eff === "printed" ? "remaining" : "printed"; }
  function pstatLabel(eff) { return eff === "printed" ? "printed" : eff === "printing" ? "printing" : "remaining"; }

  function rowHtml(p, row, printerName, job) {
    var thumb = safeUrl(p.thumb_url) || (row && safeUrl(row.preview_iso_url));
    var img = thumb
      ? '<button type="button" class="rthumb" data-plate-open="' + esc(p.id) + '" aria-label="Open images for ' + esc(p.label) + '"><img src="' + esc(thumb) + '" alt="" loading="lazy"></button>'
      : '<span class="rthumb rthumb-empty" aria-hidden="true">no<br>image</span>';
    var chips = '<span class="badge pstat" data-pstat="' + esc(p.eff) + '">' + esc(pstatLabel(p.eff)) + (p.auto ? " · live" : "") + "</span>";
    if (p.printer && p.printer !== "any") chips += '<span class="badge">' + esc(printerName(p.printer)) + "</span>";
    chips += row
      ? '<span class="badge sliced">sliced</span><span class="stats">' + esc(fmtTime(row.est_minutes)) + (row.filament_g ? " · " + Math.round(row.filament_g) + "g" : "") + "</span>"
      : '<span class="badge unsliced">not sliced</span>';
    if (p.detail) chips += '<span class="stats pdetail">' + esc(p.detail) + "</span>";
    if (job) chips += '<span class="badge queued">' + (job.status === "printing"
      ? "printing on " + esc(printerName(job.claimed_by)) : "queued → " + esc(printerName(job.target_printer))) + "</span>";
    var done = p.eff === "printed";
    var btn = '<button type="button" class="plate-toggle" data-plate-toggle="' + esc(p.id) + '" data-plate-next="' + nextStatus(p.eff) + '" aria-pressed="' + done + '" aria-label="' +
      (done ? "Printed. Tap to mark " + esc(p.label) + " remaining" : "Mark " + esc(p.label) + " as printed") + '">' + (done ? "✓ Printed" : "Mark printed") + "</button>";
    var addBtns = (!done && p.eff !== "printing" && !job)
      ? '<span class="qbtns queue-assign plate-queue"><span class="addq">Add to queue</span>' +
        ["p1p","u1","any"].map(function (pr) { return '<button type="button" class="copy-btn" data-q-plate="' + esc(p.id) + '" data-q-assign="' + pr + '">' + esc(printerName(pr).replace("either printer","Any")) + "</button>"; }).join("") + "</span>"
      : "";
    return '<article class="plate-row" data-plate-id="' + esc(p.id) + '" data-pstat="' + esc(p.eff) + '">' + img +
      '<div class="plate-copy"><h3 data-plate-open="' + esc(p.id) + '">' + esc(p.label) + '</h3><p class="meta line-b">' + chips + addBtns + "</p></div>" + btn + "</article>";
  }
  /* opts: { rows: catalog rows, live: printer_latest rows, printerName: fn } */
  function panelHtml(project, plates, opts) {
    var dec = decorate(plates, opts.live), pr = progress(dec);
    var byPlate = {}; (opts.jobs || []).forEach(function (j) { if (j.plate_id != null) byPlate[String(j.plate_id)] = j; });
    var rows = dec.map(function (p) { return rowHtml(p, linkedRow(p, opts.rows), opts.printerName, byPlate[String(p.id)]); }).join("");
    return '<div class="plates" data-plates="' + esc(project) + '" aria-label="Plates for ' + esc(project) + '">' +
      '<div class="plates-head"><b>Plates</b><span class="plates-count">' + esc(pr.text) + (pr.printing ? " · " + pr.printing + " printing" : "") +
      '</span><span class="qbtns queue-assign set-queue"><span class="addq">Add set to queue</span>' +
      ["p1p","u1","any"].map(function (pr) { return '<button type="button" class="copy-btn" data-q-set="' + esc(project) + '" data-q-assign="' + pr + '">' + esc(opts.printerName(pr).replace("either printer","Any")) + "</button>"; }).join("") +
      '</span><span class="plates-bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + pr.total + '" aria-valuenow="' + pr.done + '"><i style="width:' + pr.pct + '%"></i></span></div>' +
      rows + "</div>";
  }
  return { normFile: normFile, byProject: byProject, decorate: decorate, progress: progress, linkedRow: linkedRow,
    nextStatus: nextStatus, panelHtml: panelHtml, rowHtml: rowHtml, isRunning: isRunning, fmtTime: fmtTime };
});
