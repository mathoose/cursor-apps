/* Filament colors for the Queue tab. No DOM, no network. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.QueueColors = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var NAMES = {
    white: "#ffffff", black: "#161616", red: "#c12e1f", blue: "#1a4cff",
    green: "#1b7a32", yellow: "#f5d000", gray: "#8a8a8a", grey: "#8a8a8a",
    orange: "#ff7a00", pink: "#ff7eb3", purple: "#7a3cff", brown: "#6b3a1f"
  };
  function normHex(h) {
    var s = String(h || "").trim().toLowerCase();
    if (/^#[0-9a-f]{3}$/.test(s)) s = "#" + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
    return /^#[0-9a-f]{6}$/.test(s) ? s : "";
  }
  function unique(list) {
    var seen = {}, out = [];
    (list || []).forEach(function (c) {
      if (!c || !c.hex || seen[c.hex]) return;
      seen[c.hex] = 1;
      out.push(c);
    });
    return out;
  }
  /* Colors a sliced plate needs, from the catalog filament string. */
  function neededColors(filament) {
    var text = String(filament || "");
    var hexes = text.match(/#[0-9a-fA-F]{3,6}/g) || [];
    return unique(hexes.map(function (h) { return { hex: normHex(h), name: "" }; }).filter(function (c) { return c.hex; }));
  }
  /* U1 slots the Mac hub already puts in the file name or status line: T0white, T1 #161616. */
  function loadedFromText(text) {
    var src = String(text || "");
    var out = [];
    var named = src.match(/T(\d)\s*([a-z]+)/gi) || [];
    named.forEach(function (token) {
      var m = /T(\d)\s*([a-z]+)/i.exec(token);
      if (!m || !NAMES[m[2].toLowerCase()]) return;
      out.push({ slot: "T" + m[1], name: m[2].toLowerCase(), hex: NAMES[m[2].toLowerCase()] });
    });
    var paired = src.match(/T(\d)\s*(#[0-9a-fA-F]{3,6})/g) || [];
    paired.forEach(function (token) {
      var m = /T(\d)\s*(#[0-9a-fA-F]{3,6})/.exec(token);
      var hex = m && normHex(m[2]);
      if (hex) out.push({ slot: "T" + m[1], name: "", hex: hex });
    });
    if (!out.length) {
      (src.match(/#[0-9a-fA-F]{3,6}/g) || []).forEach(function (h) {
        var hex = normHex(h);
        if (hex) out.push({ slot: "", name: "", hex: hex });
      });
    }
    return unique(out);
  }
  function mismatch(needed, loaded) {
    var have = {};
    (loaded || []).forEach(function (c) { if (c && c.hex) have[c.hex] = 1; });
    return (needed || []).filter(function (c) { return c && c.hex && !have[c.hex]; });
  }
  return { NAMES: NAMES, normHex: normHex, neededColors: neededColors, loadedFromText: loadedFromText, mismatch: mismatch };
});
