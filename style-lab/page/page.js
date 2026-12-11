/* My page. Reads the Style Lab look in style-lab-v1 and paints the saved habit board. */
(function () {
  var PAPERS = {
    warm: { bg: "#f4ebe3", surface: "#fffaf6", ink: "#2c1c12", muted: "#7a6456", border: "#ead9cc" },
    cool: { bg: "#eef1f4", surface: "#ffffff", ink: "#14202b", muted: "#5c6b78", border: "#d5dee6" },
    dotted: { bg: "#fbfaf5", surface: "#ffffff", ink: "#111111", muted: "#6f6a63", border: "rgba(20, 20, 20, 0.12)" },
    white: { bg: "#ffffff", surface: "#f7f7f5", ink: "#111111", muted: "#6b6b66", border: "#e6e6e1" },
    sage: { bg: "#91a583", surface: "#f3f6f0", ink: "#1c2416", muted: "#3e4a38", border: "#d5e0cc" }
  };
  var ACCENTS = {
    terracotta: { hex: "#c2410c", soft: "#ffedd5" },
    violet: { hex: "#8b5cf6", soft: "#ede9fe" },
    green: { hex: "#15803d", soft: "#dcfce7" },
    blue: { hex: "#1d4ed8", soft: "#dbeafe" },
    ink: { hex: "", soft: "#f3efe8" },
    orange: { hex: "#bf7b58", soft: "#f6e6da" }
  };
  var CORNERS = { soft: "16px", small: "8px", round: "28px", sharp: "2px" };
  var FONTS = {
    system: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    serif: '"Iowan Old Style", Palatino, "Palatino Linotype", Georgia, serif',
    rounded: 'ui-rounded, "SF Pro Rounded", "Nunito", system-ui, -apple-system, sans-serif',
    mono: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace',
    condensed: '"Arial Narrow", "Helvetica Neue Condensed", "Franklin Gothic Medium", Impact, sans-serif'
  };

  function applyLook() {
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem("style-lab-v1") || "null"); } catch (e) { saved = null; }
    var current = saved && saved.current ? saved.current : {
      paper: "warm", accent: "terracotta", corners: "soft", type: "system", lift: "soft"
    };
    var theme = current.hallmark && window.HALLMARK_CATALOG ? HALLMARK_CATALOG.themes[current.hallmark] : null;
    var paper = (current.paper === "theme" && theme && theme.paper) || PAPERS[current.paper] || PAPERS.warm;
    var named = ACCENTS[current.accent];
    var accent = paper.ink;
    var soft = "#ffedd5";
    if (current.accent === "theme" && theme && theme.accent) {
      accent = theme.accent.value;
      soft = theme.accent.soft || theme.accent.value;
    } else if (named) {
      accent = named.hex || paper.ink;
      soft = named.soft;
    }
    var radius = CORNERS[current.corners] || "16px";
    if (theme && theme.look && current.corners === theme.look.corners) radius = theme.radius;
    var face = FONTS[current.type] || FONTS.system;
    if (theme && theme.look && current.type === theme.look.type) face = theme.font;
    var shadow = "none";
    if (theme && theme.look && current.lift === theme.look.lift) shadow = theme.shadow;
    else if (current.lift === "raised") shadow = "0 16px 32px rgba(44, 28, 18, 0.18)";
    else if (current.lift === "soft") shadow = "0 8px 20px rgba(44, 28, 18, 0.08)";
    var root = document.documentElement;
    [
      ["--bg", paper.bg],
      ["--surface", paper.surface],
      ["--ink", paper.ink],
      ["--muted", paper.muted],
      ["--border", paper.border],
      ["--accent", accent],
      ["--accent-soft", soft],
      ["--on-accent", paper.surface],
      ["--accent-text", accent],
      ["--radius", radius],
      ["--card-shadow", shadow],
      ["--pad", "4px"],
      ["--gap", "4px"],
      ["--lab-bg", paper.bg],
      ["--lab-surface", paper.surface],
      ["--lab-ink", paper.ink],
      ["--lab-muted", paper.muted],
      ["--lab-line", paper.border],
      ["--lab-accent", accent]
    ].forEach(function (pair) { root.style.setProperty(pair[0], pair[1]); });
    document.body.style.fontFamily = face;
    var link = document.getElementById("themeFont");
    if (theme && theme.fontHref) {
      if (!link) {
        link = document.createElement("link");
        link.id = "themeFont";
        link.rel = "stylesheet";
        document.head.appendChild(link);
      }
      if (link.getAttribute("href") !== theme.fontHref) link.setAttribute("href", theme.fontHref);
    } else if (link) {
      link.parentNode.removeChild(link);
    }
  }

  applyLook();
  window.addEventListener("storage", function (event) {
    if (!event.key || event.key === "style-lab-v1") applyLook();
  });
  window.addEventListener("pageshow", applyLook);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") applyLook();
  });

  fetch("../../versions.json").then(function (res) {
    return res.ok ? res.json() : null;
  }).then(function (data) {
    var node = document.getElementById("ver");
    if (node && data && data.apps && data.apps["style-lab"]) node.textContent = "Style Lab v" + data.apps["style-lab"];
  }).catch(function () {});

  function mount() {
    var host = document.getElementById("board");
    if (!host || !window.HabitViews) return;
    HabitViews.whenReady(function () { HabitViews.renderPage(host); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
