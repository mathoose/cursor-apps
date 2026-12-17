/* Settings sheet: printer names + foreign-object clear tally.
   A failed or missing Supabase read never throws out of this file. */
(function () {
  "use strict";

  var URL = "https://ezdurvqypjrnwvnrcjor.supabase.co";
  var ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV6ZHVydnF5cGpybnd2bnJjam9yIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1OTI2MjksImV4cCI6MjExMjE2ODYyOX0.HEJklwnl0R1Ch4Durl98HvCDJF_TTVF14NHlcf0LoBY";
  var PRINTERS = ["p1p", "u1"];
  var C = window.PrinterClears;
  var F = window.PrinterFormat;

  var dialog = document.getElementById("printer-settings");
  var body = document.getElementById("printer-settings-body");
  var totalEl = document.getElementById("ps-total");
  var openBtn = document.getElementById("open-printer-settings");
  if (!dialog || !body || !C || !F) return;

  var sb = null;
  try {
    if (window.supabase && window.supabase.createClient) {
      sb = window.supabase.createClient(URL, ANON_KEY, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
      });
    }
  } catch (e) { sb = null; }

  var events = [];
  var logState = "loading";
  var built = false;

  function stamp(iso) {
    if (!iso) return "";
    try {
      if (F.stampET) return F.stampET(iso);
    } catch (e) { /* fall through */ }
    var t = Date.parse(iso);
    if (!isFinite(t)) return "";
    return new Date(t).toLocaleString();
  }

  function summary() {
    try { return C.tally(events, C.readOffsets()); }
    catch (e) { return { p1p: { logged: 0, hand: 0, total: 0, latest: "" }, u1: { logged: 0, hand: 0, total: 0, latest: "" }, total: 0 }; }
  }

  function setText(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function splitLine(row) {
    if (logState === "loading") return "Checking the log…";
    if (logState === "error") return "Log unreachable · by hand " + row.hand;
    return "Logged " + row.logged + " · By hand " + row.hand;
  }

  function paint() {
    try { paintInner(); }
    catch (e) {
      if (!body.textContent) body.textContent = "Settings couldn’t draw. Close and try again.";
    }
  }

  function paintInner() {
    ensure();
    var view = summary();
    if (totalEl) totalEl.textContent = "Foreign object clears · " + view.total;
    PRINTERS.forEach(function (id) {
      var row = view[id];
      setText("ps-count-" + id, String(row.total));
      setText("ps-split-" + id, splitLine(row));
      var when = row.latest ? "Last recorded " + stamp(row.latest) : "No recorded clear yet";
      setText("ps-when-" + id, when);
    });
    var note = document.getElementById("ps-note");
    if (note) {
      note.textContent = logState === "error"
        ? "The clear log couldn’t be read. Totals are the by-hand count only. U1 starts at 1 for the remote clear on Dec 16, 9:55 PM ET (drawer 2 plate 4)."
        : "Logged counts each Mac auto-continue of a dirty-bed / foreign-object pause. By hand is a clear on the printer that wasn’t logged. U1 starts at 1 for the remote clear on Dec 16, 9:55 PM ET (drawer 2 plate 4).";
    }
  }

  function el(tag, attrs, text) {
    var node = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    if (text != null) node.textContent = text;
    return node;
  }

  function ensure() {
    if (built) return;
    built = true;
    body.textContent = "";
    var grid = el("div", { class: "ps-grid" });
    PRINTERS.forEach(function (id) {
      var name = F.printerName(id);
      var card = el("section", { class: "ps-card", "data-printer": id });
      var label = el("label", { class: "ps-name" });
      label.appendChild(el("span", null, "Name"));
      var input = el("input", {
        type: "text",
        value: name,
        maxlength: "40",
        autocomplete: "off",
        spellcheck: "false",
        "data-printer-name": id,
        "aria-label": (id === "u1" ? "U1" : "P1P") + " name"
      });
      input.value = name;
      label.appendChild(input);
      card.appendChild(label);

      var tally = el("div", { class: "ps-tally" });
      tally.appendChild(el("p", { class: "ps-k" }, "Foreign object clears"));
      var row = el("div", { class: "ps-countrow" });
      var num = el("p", { class: "ps-num" });
      num.appendChild(el("b", { id: "ps-count-" + id }, "0"));
      num.appendChild(el("span", null, "clears"));
      row.appendChild(num);
      var step = el("div", { class: "ps-step" });
      step.appendChild(el("button", {
        type: "button",
        "data-fo": "-1",
        "data-printer": id,
        "aria-label": "One fewer " + name + " clear by hand"
      }, "−"));
      step.appendChild(el("button", {
        type: "button",
        "data-fo": "1",
        "data-printer": id,
        "aria-label": "One more " + name + " clear by hand"
      }, "+"));
      row.appendChild(step);
      tally.appendChild(row);
      tally.appendChild(el("p", { class: "ps-split", id: "ps-split-" + id }, "Checking the log…"));
      tally.appendChild(el("p", { class: "ps-when", id: "ps-when-" + id }, ""));
      card.appendChild(tally);
      grid.appendChild(card);
    });
    body.appendChild(grid);
    body.appendChild(el("p", { class: "ps-note", id: "ps-note" }, ""));
  }

  function rowsFrom(data) {
    if (typeof data === "string") {
      try { data = JSON.parse(data); } catch (e) { return null; }
    }
    if (!Array.isArray(data)) return null;
    return data.filter(function (row) { return row && typeof row === "object"; });
  }

  function loadEvents() {
    if (!sb) {
      logState = "error";
      paint();
      return Promise.resolve();
    }
    var rpc = sb.rpc("foreign_object_clears").then(function (res) {
      if (!res || res.error) return { rows: [], ok: false };
      var rows = rowsFrom(res.data);
      return rows ? { rows: rows, ok: true } : { rows: [], ok: false };
    }).catch(function () { return { rows: [], ok: false }; });

    var updates = sb.from("printer_updates").select("id,created_at,printer,kind,message")
      .or("message.ilike.%auto-continue%,message.ilike.%foreign_object_clear%")
      .order("created_at", { ascending: false })
      .limit(200)
      .then(function (res) {
        if (!res || res.error || !Array.isArray(res.data)) return { rows: [], ok: false };
        return {
          ok: true,
          rows: res.data.map(function (row) {
            return {
              id: row.id,
              at: row.created_at,
              printer: row.printer,
              kind: row.kind,
              message: row.message
            };
          })
        };
      }).catch(function () { return { rows: [], ok: false }; });

    return Promise.all([rpc, updates]).then(function (parts) {
      events = parts[0].rows.concat(parts[1].rows);
      logState = (parts[0].ok || parts[1].ok) ? "ok" : "error";
      paint();
    }).catch(function () {
      events = [];
      logState = "error";
      paint();
    });
  }

  function open() {
    try {
      paint();
      if (typeof dialog.showModal === "function" && !dialog.open) dialog.showModal();
      else dialog.setAttribute("open", "");
      if (openBtn) openBtn.setAttribute("aria-expanded", "true");
      loadEvents();
    } catch (e) { /* leave the page usable */ }
  }

  function close() {
    try {
      if (typeof dialog.close === "function" && dialog.open) dialog.close();
      else dialog.removeAttribute("open");
    } catch (e) { dialog.removeAttribute("open"); }
    if (openBtn) openBtn.setAttribute("aria-expanded", "false");
  }

  if (openBtn) openBtn.addEventListener("click", function (e) {
    e.preventDefault();
    open();
  });
  var closeBtn = document.getElementById("printer-settings-close");
  if (closeBtn) closeBtn.addEventListener("click", close);
  dialog.addEventListener("click", function (e) {
    if (e.target === dialog) close();
  });
  dialog.addEventListener("close", function () {
    if (openBtn) openBtn.setAttribute("aria-expanded", "false");
  });

  body.addEventListener("click", function (e) {
    var btn = e.target.closest && e.target.closest("[data-fo]");
    if (!btn) return;
    try {
      C.adjust(btn.getAttribute("data-printer"), Number(btn.getAttribute("data-fo")), C.readOffsets());
      paint();
    } catch (err) { /* offset stays as stored */ }
  });

  body.addEventListener("input", function (e) {
    var input = e.target;
    if (!input || !input.getAttribute || !input.hasAttribute("data-printer-name")) return;
    try {
      F.savePrinterName(input.getAttribute("data-printer-name"), input.value);
      window.dispatchEvent(new Event("printer-names"));
    } catch (err) { /* name stays on the default */ }
  });

  window.PrinterSettings = { open: open, close: close, reload: loadEvents };
})();
