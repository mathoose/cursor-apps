(function () {
  "use strict";

  function show(id) {
    document.querySelectorAll("[data-panel]").forEach(function (panel) {
      panel.hidden = panel.getAttribute("data-panel") !== id;
    });
    document.querySelectorAll(".bottom-nav [data-tab]").forEach(function (btn) {
      var on = btn.getAttribute("data-tab") === id;
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
    if (id === "ready" && window.PrinterReady) window.PrinterReady.show();
    if (id === "drawer" && window.DrawerApp) window.DrawerApp.show();
    if (window.AppsQuickExport && window.AppsQuickExport.syncPad) window.AppsQuickExport.syncPad();
    try {
      if (id === "live") history.replaceState(null, "", location.pathname + location.search);
      else history.replaceState(null, "", "#" + id);
    } catch (e) { /* ignore */ }
  }

  document.querySelector(".bottom-nav").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-tab]");
    if (!btn) return;
    show(btn.getAttribute("data-tab"));
  });

  var hash = (location.hash || "").replace("#", "");
  if (hash === "ready" || hash === "drawer" || hash === "live") show(hash);
  window.PrinterTabs = { show: show };
  if (window.__printerBooted) window.__printerBooted();
})();
