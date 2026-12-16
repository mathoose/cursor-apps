/* Include from each app: <script src="../apps-shell.js" defer></script> */
(function () {
  "use strict";
  window.APPS_HOME_URL = "https://mathoose.github.io/cursor-apps/";

  var backSvg =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">' +
    '<path d="M15 18l-6-6 6-6"/></svg>';

  function getAppIdFromPath() {
    var path = window.location.pathname.replace(/\/$/, "");
    var segments = path.split("/").filter(Boolean);
    if (!segments.length) return null;
    var last = segments[segments.length - 1];
    if (/\.html$/i.test(last)) {
      return segments.length > 1 ? segments[segments.length - 2] : null;
    }
    return last;
  }

  function versionsUrl() {
    var scripts = document.querySelectorAll("script[src]");
    var i;
    for (i = 0; i < scripts.length; i++) {
      var src = scripts[i].getAttribute("src") || "";
      if (/apps-shell\.js(\?|$)/.test(src)) {
        return scripts[i].src.replace(/apps-shell\.js(\?.*)?$/, "versions.json");
      }
    }
    return "versions.json";
  }

  function loadVersions() {
    return fetch(versionsUrl() + "?" + Date.now())
      .then(function (r) {
        return r.ok ? r.json() : null;
      })
      .catch(function () {
        return null;
      });
  }

  function versionInteger(text) {
    var n = String(text || "").split("·")[0].trim();
    return /^\d+$/.test(n) ? n : "";
  }

  function assetVersion(url) {
    var m = String(url || "").match(/[?&]v=(\d+)/);
    return m ? m[1] : "";
  }

  function reloadIfStaleApp(versionText) {
    var want = versionInteger(versionText);
    if (!want) return false;
    var stale = false;
    document.querySelectorAll("script[src]").forEach(function (node) {
      var src = node.getAttribute("src") || "";
      if (!/(^|\/)app\.js(\?|$)/.test(src)) return;
      var have = assetVersion(src);
      if (have && have !== want) stale = true;
    });
    document.querySelectorAll("link[rel='stylesheet']").forEach(function (node) {
      var href = node.getAttribute("href") || "";
      if (!/(^|\/)styles\.css(\?|$)/.test(href)) return;
      var have = assetVersion(href);
      if (have && have !== want) stale = true;
    });
    if (!stale) return false;
    var url = new URL(window.location.href);
    if (url.searchParams.get("appv") === want) return false;
    url.searchParams.set("appv", want);
    window.location.replace(url.toString());
    return true;
  }

  // Export bubble rule (2026-12-16): label "Export · Nd"; neutral through
  // 3 days, turns red after 3 days and deepens daily; never = deepest red.
  function exportDaysLabel(days) {
    if (days == null) return "Export · never";
    return "Export · " + days + "d";
  }
  function exportDaysStyle(days) {
    if (days != null && days <= 3) return { background: "hsl(150 45% 88%)", color: "#14532d" };
    var over = days == null ? 11 : Math.min(11, days - 3);
    var light = Math.max(42, 86 - over * 4);
    return { background: "hsl(0 85% " + light + "%)", color: light < 62 ? "#fff" : "#7f1d1d" };
  }
  function currentExportDays() {
    return (window.AppsBackup && AppsBackup.getDaysSinceLastExport)
      ? AppsBackup.getDaysSinceLastExport() : null;
  }
  function exportLineLabel() {
    var days = currentExportDays();
    if (days == null) return "Export · never exported";
    return "Export · " + days + (days === 1 ? " day" : " days") + " since last export";
  }
  function decorateExportButtons() {
    var days = currentExportDays(), sty = exportDaysStyle(days);
    document.querySelectorAll("[data-export-days]").forEach(function (btn) {
      var lbl = exportDaysLabel(days);
      if (btn.textContent !== lbl) btn.textContent = lbl;
      btn.style.background = sty.background;
      btn.style.color = sty.color;
      btn.setAttribute("data-export-days-value", days == null ? "never" : String(days));
    });
  }
  window.AppsShellExport = { label: exportDaysLabel, style: exportDaysStyle, decorate: decorateExportButtons };

  function chromeHosts() {
    var docks = document.querySelectorAll(".bottom-dock, .bottom-nav");
    if (docks.length) return Array.prototype.slice.call(docks);
    return Array.prototype.slice.call(document.querySelectorAll(".tabbar"));
  }

  // How tall the fixed bottom chrome is, measured from the viewport bottom.
  function dockLift() {
    var lift = 0;
    chromeHosts().forEach(function (host) {
      var style = window.getComputedStyle(host);
      if (style.display === "none" || style.visibility === "hidden") return;
      var rect = host.getBoundingClientRect();
      if (rect.height < 8) return;
      var fromBottom = window.innerHeight - rect.top;
      if (fromBottom < 8 || fromBottom > window.innerHeight * 0.55) return;
      if (fromBottom > lift) lift = fromBottom;
    });
    return Math.round(lift);
  }

  function mountQuickExport() {
    decorateExportButtons();
    if (window.MutationObserver && !mountQuickExport._obs) {
      mountQuickExport._obs = new MutationObserver(function () { decorateExportButtons(); });
      mountQuickExport._obs.observe(document.body, { childList: true, subtree: true });
    }
    if (!window.AppsBackup || !AppsBackup.exportAll || !AppsBackup.downloadBundle) return;
    if (document.querySelector(".apps-quick-export-bar")) return;

    var bar = document.createElement("div");
    bar.className = "apps-quick-export-bar";
    bar.setAttribute("data-apps-export-bar", "");

    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "apps-quick-export";
    btn.id = "appsQuickExport";
    btn.addEventListener("click", function () {
      try {
        AppsBackup.downloadBundle(AppsBackup.exportAll(), AppsBackup.defaultFilename());
        refresh();
      } catch (e) { /* leave the label unchanged */ }
    });
    bar.appendChild(btn);
    var footer=document.querySelector(".app-version-footer");
    if(!footer){footer=document.createElement("footer");footer.className="app-version-footer";document.body.appendChild(footer);}
    footer.appendChild(bar);

    function refresh() {
      var days = currentExportDays(), sty = exportDaysStyle(days);
      btn.textContent = "↓ " + exportDaysLabel(days);
      btn.style.background = sty.background;
      btn.style.color = sty.color;
      btn.setAttribute("data-export-days-value", days == null ? "never" : String(days));
      btn.setAttribute("aria-label", exportLineLabel() + ". Downloads a backup of all apps.");
      decorateExportButtons();
    }

    function padTargets() {
      var nodes = [];
      function take(node) {
        if (!node || nodes.indexOf(node) >= 0) return;
        nodes.push(node);
      }
      take(document.querySelector(".app"));
      take(document.querySelector("main"));
      take(document.getElementById("app"));
      // Apps with min-height: 100dvh need the clearance inside the root, not only on body.
      if (!nodes.length) take(document.body);
      return nodes;
    }

    function syncPad() {
      var lift = dockLift();
      document.documentElement.style.setProperty("--apps-dock-lift", lift + "px");
      return;
      var lift = dockLift();
      bar.classList.toggle("is-above-dock", lift > 0);
      bar.style.bottom = lift ? lift + "px" : "0px";

      var barRect = bar.getBoundingClientRect();
      var barTop = barRect.height > 2 ? barRect.top : window.innerHeight - 44;
      var needed = Math.ceil(window.innerHeight - barTop) + 2;
      if (needed < 16) needed = 16;

      document.documentElement.style.setProperty("--apps-export-offset", needed + "px");
      document.body.style.paddingBottom = "";
      var bodyBase = parseFloat(window.getComputedStyle(document.body).paddingBottom) || 0;
      document.body.style.paddingBottom = Math.max(Math.ceil(bodyBase), needed) + "px";

      padTargets().forEach(function (node) {
        if (node === document.body) return;
        node.style.paddingBottom = "";
        var base = parseFloat(window.getComputedStyle(node).paddingBottom) || 0;
        node.style.paddingBottom = Math.max(Math.ceil(base), needed) + "px";
        node.style.boxSizing = "border-box";
      });
    }

    refresh();
    document.body.classList.add("apps-has-quick-export");
    syncPad();

    if (window.ResizeObserver) {
      var observer = new ResizeObserver(function () { syncPad(); });
      observer.observe(bar);
      observer.observe(btn);
      chromeHosts().forEach(function (host) { observer.observe(host); });
    }
    window.addEventListener("resize", syncPad);
    if (window.visualViewport) window.visualViewport.addEventListener("resize", syncPad);
    if (window.MutationObserver) {
      new MutationObserver(function () { syncPad(); }).observe(document.body, {
        attributes: true,
        attributeFilter: ["class"]
      });
    }
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible") {
        refresh();
        syncPad();
      }
    });
    window.AppsQuickExport = { refresh: refresh, syncPad: syncPad };
  }

  function showAppVersion(versionText) {
    if (!versionText) return;
    if (document.querySelector(".app-version")) return;

    if (document.querySelector(".bottom-nav") || document.querySelector(".tabbar") || document.querySelector(".bottom-dock")) {
      document.body.classList.add("has-bottom-nav");
    }

    var footer = document.querySelector(".app-version-footer");
    var fresh = !footer;
    if (fresh) {
      footer = document.createElement("footer");
      footer.className = "app-version-footer";
    }
    var node = document.createElement("p");
    node.className = "app-version";
    node.setAttribute("aria-label", "App version");
    node.textContent = "v" + versionText;
    var bar = footer.querySelector(".apps-quick-export-bar");
    if (bar) footer.insertBefore(node, bar); else footer.appendChild(node);
    if (fresh) {
      var main = document.querySelector("main");
      if (main && main.parentNode) main.parentNode.insertBefore(footer, main.nextSibling);
      else document.body.appendChild(footer);
    }
  }


  // Deep link: ../<app>/#export downloads the all-apps backup on arrival
  // (Project Hub Export links). Loads apps-backup.js if the app didn't.
  function runHashExport() {
    if (window.location.hash !== "#export") return;
    function go() {
      try {
        AppsBackup.downloadBundle(AppsBackup.exportAll(), AppsBackup.defaultFilename());
        if (window.AppsQuickExport) AppsQuickExport.refresh();
      } catch (e) { /* leave hash so a manual tap can retry */ return; }
      try {
        history.replaceState(null, "", window.location.pathname + window.location.search);
      } catch (e) {}
    }
    if (window.AppsBackup && AppsBackup.exportAll) { go(); return; }
    var scripts = document.querySelectorAll("script[src]");
    var base = "";
    for (var i = 0; i < scripts.length; i++) {
      var src = scripts[i].getAttribute("src") || "";
      if (/apps-shell\.js(\?|$)/.test(src)) {
        base = scripts[i].src.replace(/apps-shell\.js(\?.*)?$/, "");
        break;
      }
    }
    var sc = document.createElement("script");
    sc.src = base + "apps-backup.js";
    sc.onload = go;
    document.head.appendChild(sc);
  }
  window.addEventListener("hashchange", runHashExport);

  document.addEventListener("DOMContentLoaded", function () {
    runHashExport();
    document.querySelectorAll("[data-apps-home]").forEach(function (el) {
      if (!el.getAttribute("href")) el.setAttribute("href", window.APPS_HOME_URL);
    });

    mountQuickExport();

    var appId = getAppIdFromPath();
    if (!appId) return;

    loadVersions().then(function (versions) {
      if (!versions || !versions.apps) return;
      if (reloadIfStaleApp(versions.apps[appId])) return;
      showAppVersion(versions.apps[appId]);
    });
  });
})();
