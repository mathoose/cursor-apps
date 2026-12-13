(function () {
  var KEY = "style-lab-v1";
  // Habits 2.0 (habits-2/styles.css): warm paper, terracotta, system, max-tight, square chips
  var HABITS2_COLORS = { paper: "#f4ebe3", surface: "#fffaf6", ink: "#2c1c12", muted: "#7a6456", accent: "#c2410c", chart: "#ff8a3d" };
  var BASE = {
    paper: "warm",
    accent: "terracotta",
    density: "max",
    graph: "line",
    picture: "icon",
    corners: "small",
    cornerPx: 8,
    chipShape: "square",
    chipSize: "s",
    starter: "habits2",
    edgePad: 4,
    rowGap: 3,
    fontSize: 14,
    headingScale: 100,
    numberScale: 100,
    colors: Object.assign({}, HABITS2_COLORS),
    type: "system",
    motion: "press",
    show: "status",
    spring: "still",
    lift: "soft",
    start: "phone",
    idea: "",
    hallmark: ""
  };

  // v20: these MUST be initialized before buildEdit/buildStarters run below.
  // In v19 they were assigned at the bottom of the IIFE, so buildEdit threw
  // on COLOR_FIELDS.forEach and Edit + the 12-starter grid never rendered.
  var COLOR_FIELDS = [["paper","Paper"],["surface","Surface"],["ink","Ink"],["muted","Muted"],["accent","Accent"],["chart","Chart"]];
  var STARTER_PAGE = 12;
  var SLIDERS = [["edgePad",0,16,"px"],["rowGap",0,16,"px"],["fontSize",11,19,"px"],["headingScale",80,140,"%"],["numberScale",70,150,"%"]];
  var FONTS = {
    system: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    serif: '"Iowan Old Style", Palatino, "Palatino Linotype", Georgia, serif',
    rounded: 'ui-rounded, "SF Pro Rounded", "Nunito", system-ui, -apple-system, sans-serif',
    mono: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace',
    condensed: '"Arial Narrow", "Helvetica Neue Condensed", "Franklin Gothic Medium", Impact, sans-serif'
  };

  // Paper and accent colors come from each guide's public pages, checked Dec 4, 2026.
  // Muted, border, and soft tones are close matches so the sample stays readable.
  var GUIDES = {
    apple: {
      label: "Apple",
      name: "Apple’s Human Interface Guidelines",
      url: "https://developer.apple.com/design/human-interface-guidelines",
      note: "Grouped lists on a gray page, system blue, the system font, and 44-point touch targets.",
      paper: { phrase: "Apple’s grouped gray", bg: "#f2f2f7", surface: "#ffffff", ink: "#000000", muted: "#6e6e73", border: "#c6c6c8" },
      accent: { phrase: "Apple’s system blue", hex: "#007aff", soft: "#e0efff", on: "#ffffff" },
      look: { density: "cozy", corners: "small", type: "system", lift: "none", spring: "still" }
    },
    material: {
      label: "Material 3",
      name: "Google’s Material 3",
      url: "https://m3.material.io",
      note: "Google’s guide. Fully rounded buttons, a purple baseline color, and soft tonal surfaces.",
      paper: { phrase: "Material’s near-white", bg: "#fffbfe", surface: "#ffffff", ink: "#1c1b1f", muted: "#625b71", border: "#e7e0ec" },
      accent: { phrase: "Material’s baseline purple", hex: "#6750a4", soft: "#eaddff", on: "#ffffff" },
      look: { density: "cozy", corners: "round", type: "system", lift: "soft", spring: "soft" }
    },
    govuk: {
      label: "GOV.UK",
      name: "the GOV.UK Design System",
      url: "https://design-system.service.gov.uk",
      note: "Square corners, a green button, and near-black text on white.",
      paper: { phrase: "GOV.UK white", bg: "#ffffff", surface: "#f4f8fb", ink: "#0b0c0c", muted: "#484949", border: "#cecece" },
      accent: { phrase: "GOV.UK green", hex: "#0f7a52", soft: "#cfe4dc", on: "#ffffff" },
      look: { density: "cozy", corners: "sharp", type: "system", lift: "none", spring: "still" }
    },
    ft: {
      label: "FT",
      name: "the Financial Times’ Origami",
      url: "https://o3.origami.ft.com",
      note: "The FT’s pink paper, a serif for headlines, and teal for links.",
      paper: { phrase: "FT pink", bg: "#fff1e5", surface: "#fff9f5", ink: "#33302e", muted: "#66605c", border: "#e6d9ce" },
      accent: { phrase: "FT teal", hex: "#0d7680", soft: "#f2dfce", on: "#ffffff" },
      look: { density: "cozy", corners: "sharp", type: "serif", lift: "none", spring: "still" }
    },
    duolingo: {
      label: "Duolingo",
      name: "Duolingo’s shape language",
      url: "https://blog.duolingo.com/shape-language-duolingos-art-style/",
      note: "Feather green on white, and rounded shapes with no points.",
      paper: { phrase: "Duolingo white", bg: "#ffffff", surface: "#ffffff", ink: "#4b4b4b", muted: "#777777", border: "#e5e5e5" },
      accent: { phrase: "Feather green", hex: "#58cc02", soft: "#d7ffb8", on: "#ffffff", text: "#3f9400" },
      look: { density: "cozy", corners: "soft", type: "rounded", lift: "raised", spring: "bouncy" }
    },
    carbon: {
      label: "Carbon",
      name: "IBM’s Carbon",
      url: "https://carbondesignsystem.com",
      note: "IBM’s guide. Square corners, one blue, and gray layers in place of shadows.",
      paper: { phrase: "Carbon white", bg: "#ffffff", surface: "#f4f4f4", ink: "#161616", muted: "#525252", border: "#e0e0e0" },
      accent: { phrase: "Carbon’s Blue 60", hex: "#0f62fe", soft: "#d0e2ff", on: "#ffffff" },
      look: { density: "tight", corners: "sharp", type: "system", lift: "none", spring: "still" }
    },
    mailchimp: {
      label: "Mailchimp",
      name: "Mailchimp’s brand guide",
      url: "https://mailchimp.com/about/brand-assets/",
      note: "Cavendish yellow, Peppercorn ink, and a serif called Means for headlines.",
      paper: { phrase: "Mailchimp white", bg: "#ffffff", surface: "#f6f6f4", ink: "#241c15", muted: "#5d5245", border: "#dedddc" },
      accent: { phrase: "Cavendish yellow", hex: "#ffe01b", soft: "#fff6b8", on: "#241c15", text: "#241c15" },
      look: { density: "cozy", corners: "soft", type: "serif", lift: "none", spring: "still" }
    },
    polaris: {
      label: "Polaris",
      name: "Shopify’s Polaris",
      url: "https://shopify.dev/docs/api/polaris",
      note: "Shopify’s guide. White cards on a gray page, a near-black button, and 8 to 12px corners.",
      paper: { phrase: "Polaris gray", bg: "#f1f1f1", surface: "#ffffff", ink: "#303030", muted: "#616161", border: "#e3e3e3" },
      accent: { phrase: "Polaris near-black", hex: "#303030", soft: "#ebebeb", on: "#ffffff" },
      look: { density: "tight", corners: "small", type: "system", lift: "soft", spring: "still" }
    },
    wise: {
      label: "Wise",
      name: "Wise’s design guide",
      url: "https://wise.design",
      note: "Bright Green on white, Forest Green for words on it, and pill buttons.",
      paper: { phrase: "Wise white", bg: "#ffffff", surface: "#ecefeb", ink: "#0e0f0c", muted: "#454745", border: "#e2e2e1" },
      accent: { phrase: "Wise’s Bright Green", hex: "#9fe870", soft: "#ecefeb", on: "#163300", text: "#163300" },
      look: { density: "cozy", corners: "round", type: "system", lift: "none", spring: "still" }
    },
    guardian: {
      label: "Guardian",
      name: "the Guardian’s design guide",
      url: "https://design.theguardian.com",
      note: "Navy pill buttons, a serif for headlines, and plain white pages.",
      paper: { phrase: "Guardian white", bg: "#ffffff", surface: "#f6f6f6", ink: "#121212", muted: "#707070", border: "#dcdcdc" },
      accent: { phrase: "Guardian navy", hex: "#052962", soft: "#c1d8fc", on: "#ffffff" },
      look: { density: "cozy", corners: "round", type: "serif", lift: "none", spring: "still" }
    },
    primer: {
      label: "Primer",
      name: "GitHub’s Primer",
      url: "https://primer.style",
      note: "GitHub’s guide. 6px corners, thin gray borders, and a green main button.",
      paper: { phrase: "Primer white", bg: "#ffffff", surface: "#f6f8fa", ink: "#1f2328", muted: "#59636e", border: "#d1d9e0" },
      accent: { phrase: "Primer green", hex: "#1f883d", soft: "#dafbe1", on: "#ffffff" },
      look: { density: "tight", corners: "small", type: "system", lift: "none", spring: "still" }
    },
    uswds: {
      label: "USWDS",
      name: "the U.S. Web Design System",
      url: "https://designsystem.digital.gov",
      note: "The U.S. government’s guide. A serif for headings, a sans for the rest, and one blue.",
      paper: { phrase: "USWDS white", bg: "#ffffff", surface: "#f0f0f0", ink: "#1b1b1b", muted: "#565c65", border: "#dfe1e2" },
      accent: { phrase: "USWDS blue", hex: "#005ea2", soft: "#d9e8f6", on: "#ffffff" },
      look: { density: "cozy", corners: "sharp", type: "serif", lift: "none", spring: "still" }
    },
    threads: {
      label: "Threads",
      name: "the Design Threads search",
      url: "https://www.threads.com/search?serp_type=community_feed_attachment&q=Design%20Threads",
      note: "The search page itself. A white page, a black pill, gray dates, and a photo with a short line under the name.",
      paper: { phrase: "Threads white", bg: "#ffffff", surface: "#ffffff", ink: "#000000", muted: "#737373", border: "#efefef" },
      accent: { phrase: "a black pill", hex: "#000000", soft: "#f3f3f3", on: "#ffffff", text: "#000000" },
      look: { density: "cozy", corners: "round", type: "system", lift: "none", spring: "still", picture: "photo", show: "status", motion: "press" }
    }
  };
  var ROUNDS = [
    ["apple", "material", "govuk", "ft"],
    ["duolingo", "carbon", "mailchimp", "polaris"],
    ["wise", "guardian", "primer", "uswds"]
  ];
  // One-off ideas from posts in that search, opened Dec 5, 2026.
  // Sage #91a583 and copper #bf7b58 are sampled from the post pictures.
  var IDEAS = {
    lamp: {
      label: "Lamp",
      url: "https://www.threads.com/@designed.by.saif/post/DYpoDyfDMSQ",
      note: "A tungsten lamp on a white wall, from @designed.by.saif. Only the paper turns warm.",
      sentence: "Only the paper is warm, from a lamp-lit desk.",
      patch: { paper: "warm" }
    },
    sage: {
      label: "Sage",
      url: "https://www.threads.com/@sandro.ieva/post/DS4bbDfDR31",
      note: "A radio screen from @sandro.ieva. Sage paper, black type, and dots for the facts.",
      sentence: "Sage paper, no second color, and dots for the facts, from a radio screen.",
      patch: { paper: "sage", accent: "ink", show: "dots" }
    },
    orange: {
      label: "Orange",
      url: "https://www.threads.com/@sandro.ieva/post/DS4bbDfDR31",
      note: "A clock screen from the same post. One copper color for the number that matters. Only the accent changes.",
      sentence: "One copper accent, from a clock screen.",
      patch: { accent: "orange" }
    },
    dial: {
      label: "Dial",
      url: "https://www.threads.com/@sandro.ieva/post/DS4bbDfDR31",
      note: "A round dial from the same post. Corners go round, and the page gets a slider.",
      sentence: "Round corners and a slider, from a round dial.",
      patch: { corners: "round", motion: "slider" }
    }
  };
  var MINI_RADIUS = { sharp: "1px", small: "5px", soft: "10px", round: "16px" };
  var MINI_SHADOW = {
    none: "none",
    soft: "0 3px 8px rgba(0, 0, 0, 0.08)",
    raised: "0 6px 12px rgba(0, 0, 0, 0.18)"
  };

  var PAPERS = {
    guide: { label: "Guide" },
    theme: { label: "Theme" },
    warm: {
      label: "Warm",
      phrase: "warm cream",
      bg: "#f4ebe3",
      surface: "#fffaf6",
      ink: "#2c1c12",
      muted: "#7a6456",
      border: "#ead9cc",
      note: "Cafe paper. Coffee Map uses this. The page feels close and domestic."
    },
    cool: {
      label: "Cool",
      phrase: "cool gray",
      bg: "#eef1f4",
      surface: "#ffffff",
      ink: "#14202b",
      muted: "#5c6b78",
      border: "#d5dee6",
      note: "Office paper. Quieter. The page feels like a tool."
    },
    dotted: {
      label: "Dotted",
      phrase: "dotted cream",
      bg: "#fbfaf5",
      surface: "#ffffff",
      ink: "#111111",
      muted: "#6f6a63",
      border: "rgba(20, 20, 20, 0.12)",
      note: "Notebook paper. The page feels handwritten."
    },
    white: {
      label: "White",
      phrase: "plain white",
      bg: "#ffffff",
      surface: "#f7f7f5",
      ink: "#111111",
      muted: "#6b6b66",
      border: "#e6e6e1",
      note: "A blank page. The accent has to carry the mood."
    },
    sage: {
      label: "Sage",
      phrase: "sage",
      bg: "#91a583",
      surface: "#f3f6f0",
      ink: "#1c2416",
      muted: "#3e4a38",
      border: "#d5e0cc",
      note: "The sage field from a radio screen on Design Threads."
    }
  };

  var ACCENTS = {
    guide: { label: "Guide" },
    theme: { label: "Theme" },
    terracotta: {
      label: "Terracotta",
      phrase: "terracotta",
      hex: "#c2410c",
      soft: "#ffedd5",
      note: "Coffee Map’s accent. One warm note on the paper."
    },
    violet: {
      label: "Violet",
      phrase: "violet",
      hex: "#8b5cf6",
      soft: "#ede9fe",
      note: "Softer, and a little dressy."
    },
    green: {
      label: "Green",
      phrase: "green",
      hex: "#15803d",
      soft: "#dcfce7",
      note: "City Axes markets. Plain and outdoor."
    },
    blue: {
      label: "Blue",
      phrase: "blue",
      hex: "#1d4ed8",
      soft: "#dbeafe",
      note: "City Axes streets. Familiar, like a map link."
    },
    ink: {
      label: "Ink only",
      phrase: "the ink itself, with no second color",
      hex: "",
      soft: "#f3efe8",
      note: "No second color. Type and shape do the work."
    },
    orange: {
      label: "Orange",
      phrase: "copper orange",
      hex: "#bf7b58",
      soft: "#f6e6da",
      on: "#1a120c",
      text: "#8a4e2c",
      note: "One copper number on a clock screen from Design Threads."
    }
  };

  var DENSITY = {
    max: {
      label: "Max-tight",
      phrase: "max-tight rows, minimal empty space",
      note: "Locked principle: minimal empty space, tight rows, max info in one place."
    },
    cozy: {
      label: "Cozy",
      phrase: "cozy cards",
      note: "Cards breathe. Use this when each thing is a place or a day."
    },
    tight: {
      label: "Tight",
      phrase: "a tight list",
      note: "Rows stack. Use this when you scan a list."
    }
  };

  var GRAPHS = {
    line: { label: "Line", phrase: "line graphs with MA toggles", note: "Line + moving averages. Scrub to read values." },
    bars: { label: "Bars", phrase: "bar graphs", note: "Bars, stacked or grouped. % of high for mixed habits." },
    dots: { label: "Dots", phrase: "dot plots", note: "Dots only. Lightest ink, streaks read fast." },
    area: { label: "Area", phrase: "filled area graphs", note: "Filled area under the line. Volume at a glance." }
  };

  var PICTURES = {
    photo: {
      label: "Photo",
      phrase: "a photo leading the card",
      note: "The page leads with a picture."
    },
    icon: {
      label: "Icon",
      phrase: "a single icon",
      note: "One small mark, then the words."
    },
    none: {
      label: "None",
      phrase: "words only",
      note: "No picture. Fastest to read."
    }
  };

  var CORNERS = {
    soft: {
      label: "Soft",
      phrase: "16px corners",
      px: "16px",
      note: "The cards your apps already use."
    },
    small: {
      label: "Small",
      phrase: "8px corners",
      px: "8px",
      note: "Polaris and Primer. A tool’s corner, tighter than your apps."
    },
    round: {
      label: "Round",
      phrase: "28px corners",
      px: "28px",
      note: "Friendlier. More like a sticker than a card."
    },
    sharp: {
      label: "Sharp",
      phrase: "sharp corners",
      px: "2px",
      note: "A poster or a newspaper. More serious."
    }
  };

  var TYPES = {
    system: {
      label: "System",
      phrase: "the system font",
      note: "The phone’s font. The same voice as your apps."
    },
    serif: {
      label: "Serif",
      phrase: "a serif",
      note: "A reading face. Feels like a site you sit with, rather than a utility."
    },
    rounded: {
      label: "Rounded",
      phrase: "the rounded system font",
      note: "The phone’s font with round ends. Duolingo sets its words in a round face."
    },
    mono: {
      label: "Mono",
      phrase: "a mono face",
      note: "A fixed-width face. The page reads like a terminal."
    },
    condensed: {
      label: "Condensed",
      phrase: "a condensed face",
      note: "A narrow display face. Headlines feel like a poster."
    }
  };

  var MOTION = {
    press: {
      label: "Press",
      phrase: "only a press",
      note: "A tap scales. Nothing else moves. This is what your apps do now."
    },
    slider: {
      label: "Slider",
      phrase: "a slider",
      note: "Drag left and right to set a value. The screen moves with your finger."
    },
    drag: {
      label: "Drag",
      phrase: "dragging items to organize",
      note: "Hold a row and move it. Order is something you set by hand."
    },
    both: {
      label: "Both",
      phrase: "a slider and dragging items to organize",
      note: "A slider for a value, and rows you drag into order."
    }
  };

  var SHOWS = {
    status: {
      label: "Status",
      sentence: "Tell each fact as a name and a short status.",
      note: "A name, then a short fact. Local Events puts the time on the row."
    },
    dots: {
      label: "Dots",
      sentence: "Tell each fact with a Habit Journal mark: done, ongoing, or open.",
      note: "Habit Journal. ✓ done, ◐ ongoing, ✗ open. The mark is the fact."
    },
    week: {
      label: "Week",
      sentence: "Tell the week as a row of dots, the way Habit Journal does.",
      note: "Habit Journal’s week. Seven dots, so a streak is the fact."
    },
    checks: {
      label: "Checks",
      sentence: "Tell each fact with a checkbox, the way Jot lists do.",
      note: "Jot’s lists. A box you tick. The row is done or it isn’t."
    },
    lines: {
      label: "Lines",
      sentence: "Tell each fact as one line, the way Jot does.",
      note: "Jot’s inbox. One line. The sentence is the whole fact."
    },
    hours: {
      label: "Hours",
      sentence: "Tell the hours in a grid, the way Philly Dates does.",
      note: "Philly Dates. The name, then the hours. A filled cell means it’s on."
    },
    names: {
      label: "Names",
      sentence: "Show the name only. Details wait behind a tap, the way Philly Dates does.",
      note: "Philly Dates. The list is names. The rest waits behind a tap."
    }
  };

  var SPRINGS = {
    still: {
      label: "Still",
      sentence: "The press is still.",
      note: "The button scales and stops. No spring."
    },
    soft: {
      label: "Soft",
      sentence: "The press uses a soft spring.",
      note: "Jelly’s soft spring. The press overshoots a little, then settles."
    },
    bouncy: {
      label: "Bouncy",
      sentence: "The press uses a bouncy spring.",
      note: "Jelly’s bouncy spring. The button squashes and springs back."
    },
    snappy: {
      label: "Snappy",
      sentence: "The press uses a snappy spring.",
      note: "Jelly’s snappy spring. A fast squash with almost no bounce."
    }
  };

  var LIFTS = {
    none: {
      label: "Flat",
      sentence: "Cards are flat.",
      note: "No shadow. The edge is only the border."
    },
    soft: {
      label: "Soft",
      sentence: "Cards have a soft shadow.",
      note: "Jelly’s resting card. A light lift off the paper."
    },
    raised: {
      label: "Raised",
      sentence: "Cards have a raised shadow.",
      note: "Jelly’s raised surface. The card sits clearly above the page."
    }
  };

  var GROUPS = [
    { id: "paper", label: "Paper", book: PAPERS },
    { id: "accent", label: "Accent", book: ACCENTS },
    { id: "density", label: "Density", book: DENSITY },
    { id: "graph", label: "Graphs", book: GRAPHS },
    { id: "picture", label: "Picture", book: PICTURES },
    { id: "corners", label: "Corners", book: CORNERS },
    { id: "type", label: "Type", book: TYPES },
    { id: "motion", label: "Motion", book: MOTION },
    { id: "show", label: "Show", book: SHOWS },
    { id: "spring", label: "Spring", book: SPRINGS },
    { id: "lift", label: "Lift", book: LIFTS }
  ];

  var ROWS = {
    habit: {
      name: "Habit check",
      meta: "Done",
      line: "Habit check is done.",
      mark: "yes",
      week: [1, 1, 1, 1, 0, 1, 0],
      check: true,
      hours: [0, 1, 1, 0, 0]
    },
    event: {
      name: "Local event",
      meta: "7:30",
      line: "Local event at 7:30.",
      mark: "mid",
      week: [0, 0, 0, 0, 0, 1, 0],
      check: false,
      hours: [0, 0, 0, 1, 1]
    },
    pack: {
      name: "Packing list",
      meta: "3 left",
      line: "Packing list, 3 left.",
      mark: "no",
      week: [1, 0, 1, 0, 1, 0, 0],
      check: false,
      hours: [1, 1, 0, 0, 0]
    }
  };
  var order = ["habit", "event", "pack"];
  var KEYS = GROUPS.map(function (group) { return group.id; }).concat(["start", "idea", "hallmark", "cornerPx", "chipShape", "chipSize", "starter", "edgePad", "rowGap", "fontSize", "headingScale", "numberScale"]);
  var THEME_SEEDS = [
    { id: "theme-current", name: "Current", paper: "warm", accent: "terracotta", density: "cozy", picture: "icon", corners: "soft", type: "system", motion: "press", show: "status", spring: "still", lift: "soft", start: "phone", idea: "", hallmark: "" },
    { id: "theme-ink", name: "Ink", paper: "white", accent: "ink", density: "tight", picture: "none", corners: "sharp", type: "condensed", motion: "press", show: "lines", spring: "still", lift: "none", start: "phone", idea: "", hallmark: "" },
    { id: "theme-night", name: "Night", paper: "theme", accent: "theme", density: "tight", picture: "icon", corners: "soft", type: "system", motion: "press", show: "status", spring: "still", lift: "raised", start: "phone", idea: "", hallmark: "dusk" },
    { id: "theme-field", name: "Field", paper: "sage", accent: "green", density: "cozy", picture: "icon", corners: "round", type: "rounded", motion: "press", show: "checks", spring: "soft", lift: "soft", start: "phone", idea: "", hallmark: "" }
  ];
  var seededThemes = false;
  var droppedSplit = false;
  var activeThemeId = "";
  var HALL_PAGE = 4;
  var hallUI = { genre: "editorial", page: 0 };

  var state = load();
  if (seededThemes || droppedSplit) persist();
  var copyTimer = 0;
  var round = 0;
  var starterPage = 0;

  var sample = document.getElementById("sample");
  var shiftEl = document.getElementById("shift");
  var sentenceEl = document.getElementById("sentence");
  var tokensEl = document.getElementById("tokens");
  var copyStatus = document.getElementById("copyStatus");
  var lookList = document.getElementById("lookList");
  var lookName = document.getElementById("lookName") || document.getElementById("themeName");

  [buildStarters, buildEdit, buildSliders].forEach(function (build) {
    try { build(); } catch (e) { /* one Changes section must not hide the rest */ }
  });
  document.getElementById("starterPrev").addEventListener("click", function () { starterPage = (starterPage + starterPageCount() - 1) % starterPageCount(); buildStarters(); });
  document.getElementById("starterNext").addEventListener("click", function () { starterPage = (starterPage + 1) % starterPageCount(); buildStarters(); });
  var sampleRange = document.getElementById("sampleRange");
  if (sampleRange) sampleRange.addEventListener("input", function (event) {
    document.getElementById("sliderValue").textContent = event.target.value;
  });
  document.getElementById("copyBtn").addEventListener("click", copyStyle);
  (document.getElementById("saveForm")||{addEventListener:function(){}}).addEventListener("submit", function (event) {
    event.preventDefault();
    saveLook();
  });
  var themeName = document.getElementById("themeName");
  var themeForm = document.getElementById("themeForm");
  if (themeForm) {
    themeForm.addEventListener("submit", function (event) {
      event.preventDefault();
      saveLook(themeName.value);
      themeName.value = "";
    });
  }
  var themeRename = document.getElementById("themeRename");
  if (themeRename) {
    themeRename.addEventListener("click", function () {
      var look = themeTarget();
      var name = themeName.value.replace(/\s+/g, " ").trim().slice(0, 40);
      if (!look || !name) return;
      state.looks = state.looks.map(function (item) {
        if (item.id !== look.id) return item;
        var next = Object.assign({}, item);
        next.name = name;
        next.savedAt = new Date().toISOString();
        return next;
      });
      activeThemeId = look.id;
      state.updatedAt = new Date().toISOString();
      themeName.value = "";
      persist();
      render();
    });
  }
  var themeDelete = document.getElementById("themeDelete");
  if (themeDelete) {
    themeDelete.addEventListener("click", function () {
      var look = themeTarget();
      if (!look) return;
      state.looks = state.looks.filter(function (item) { return item.id !== look.id; });
      if (activeThemeId === look.id) activeThemeId = "";
      state.updatedAt = new Date().toISOString();
      persist();
      render();
    });
  }
  if (window.StyleLayouts && document.getElementById("layoutStage")) {
    StyleLayouts.mount({
      skin: document.getElementById("layoutSkin"),
      stage: document.getElementById("layoutStage"),
      picker: document.getElementById("layoutPicker"),
      tray: document.getElementById("favTray"),
      count: document.getElementById("favCount"),
      copyBtn: document.getElementById("copyFavs"),
      status: document.getElementById("favStatus"),
      sample: sample,
      getFavs: function () { return state.layoutFavs; },
      getViewFavs: function () { return state.layoutViewFavs; },
      getView: function () { return state.layoutView; },
      getDataset: function () { return state.layoutData; },
      setDataset: function (id) {
        state.layoutData = id === "bench" ? "bench" : "habits";
        persist();
      },
      dataHabits: document.getElementById("dataHabits"),
      dataBench: document.getElementById("dataBench"),
      setFavs: function (ids) {
        state.layoutFavs = ids;
        state.updatedAt = new Date().toISOString();
        persist();
      },
      setViewFavs: function (ids) {
        state.layoutViewFavs = ids;
        state.updatedAt = new Date().toISOString();
        persist();
      },
      setView: function (id) {
        state.layoutView = id;
        persist();
      }
    });
  }
  render();

  function groupById(id) {
    for (var i = 0; i < GROUPS.length; i++) {
      if (GROUPS[i].id === id) return GROUPS[i];
    }
    return GROUPS[0];
  }

  function buildBubbles() {
    var root = document.getElementById("bubbleRows");
    if (!root) return;
    GROUPS.forEach(function (group) {
      if (["paper","accent","density","graph","corners","type"].indexOf(group.id) >= 0) return; // Edit section covers these
      var section = document.createElement("section");
      section.className = "bubble-row";
      var title = document.createElement("h2");
      title.textContent = group.label;
      var row = document.createElement("div");
      row.className = "choices";
      row.setAttribute("role", "radiogroup");
      row.setAttribute("aria-label", group.label);
      Object.keys(group.book).forEach(function (id) {
        var option = group.book[id];
        var button = document.createElement("button");
        button.type = "button";
        button.className = "choice";
        button.dataset.group = group.id;
        button.dataset.value = id;
        button.setAttribute("role", "radio");
        if (option.bg || option.hex || id === "ink" || id === "guide" || id === "theme") {
          var swatch = document.createElement("span");
          swatch.className = "swatch";
          swatch.style.background = option.bg || option.hex || "#2c1c12";
          button.appendChild(swatch);
        }
        var text = document.createElement("span");
        text.className = "choice-label";
        text.textContent = option.label;
        button.appendChild(text);
        if (id === "guide" || id === "theme") button.hidden = true;
        button.addEventListener("click", function () {
          state.current[group.id] = id;
          if (group.id === "paper" || group.id === "accent") { state.current.colors = null; state.current.starter = "custom"; }
          if (group.id === "corners") state.current.cornerPx = { sharp: 0, small: 8, soft: 12, round: 12 }[id];
          settleIdea(state.current);
          state.question = group.id;
          state.updatedAt = new Date().toISOString();
          persist();
          render();
        });
        row.appendChild(button);
      });
      section.appendChild(title);
      section.appendChild(row);
      root.appendChild(section);
    });
  }

  function renderChoices() {
    document.querySelectorAll(".choice").forEach(function (button) {
      var on = button.dataset.value === state.current[button.dataset.group];
      button.classList.toggle("is-on", on);
      button.setAttribute("aria-checked", on ? "true" : "false");
    });
    var guide = guideOf(state.current);
    document.querySelectorAll('.choice[data-value="guide"]').forEach(function (button) {
      button.hidden = !guide;
      if (!guide) return;
      button.querySelector(".choice-label").textContent = guide.label;
      button.querySelector(".swatch").style.background =
        button.dataset.group === "paper" ? guide.paper.bg : guide.accent.hex;
    });
    var theme = themeOf(state.current);
    document.querySelectorAll('.choice[data-value="theme"]').forEach(function (button) {
      button.hidden = !theme;
      if (!theme) return;
      button.querySelector(".choice-label").textContent = theme.label;
      button.querySelector(".swatch").style.background =
        button.dataset.group === "paper" ? theme.paper.bg : theme.accent.value;
    });
    var group = groupById(state.question);
    var value = state.current[group.id];
    var note = group.book[value] ? group.book[value].note : "";
    if (value === "guide" && guide) {
      note = group.id === "paper"
        ? guide.paper.phrase + ", " + guide.paper.bg + "."
        : guide.accent.phrase + ", " + guide.accent.hex + ".";
    }
    if (value === "theme" && theme) {
      note = group.id === "paper"
        ? theme.paper.phrase + ", " + theme.paper.bgHex + "."
        : theme.label + " accent, " + theme.accent.hex + ".";
    }
    var cn = document.getElementById("choiceNote"); if (cn) cn.textContent = note ? group.label + ". " + note : "";
  }

  function buildGuides() {
    var grid = document.getElementById("guideGrid");
    grid.textContent = "";
    ROUNDS[round].forEach(function (id) {
      var guide = GUIDES[id];
      var radius = MINI_RADIUS[guide.look.corners];
      var square = document.createElement("button");
      square.type = "button";
      square.className = "guide";
      square.dataset.guide = id;
      square.setAttribute("role", "radio");
      square.setAttribute("aria-label", guide.label);
      square.style.background = guide.paper.bg;
      square.style.color = guide.paper.ink;
      square.style.fontFamily = FONTS[guide.look.type];

      var name = document.createElement("strong");
      name.className = "guide-name";
      name.textContent = guide.label;

      var card = document.createElement("span");
      card.className = "guide-card";
      card.style.background = guide.paper.surface;
      card.style.borderColor = guide.paper.border;
      card.style.borderRadius = radius;
      card.style.boxShadow = MINI_SHADOW[guide.look.lift];
      var lineOne = document.createElement("i");
      lineOne.style.background = guide.paper.ink;
      var lineTwo = document.createElement("i");
      lineTwo.style.background = guide.paper.muted;
      card.appendChild(lineOne);
      card.appendChild(lineTwo);

      var button = document.createElement("span");
      button.className = "guide-btn";
      button.textContent = "Open";
      button.style.background = guide.accent.hex;
      button.style.color = guide.accent.on;
      button.style.borderRadius = guide.look.corners === "round" ? "999px" : radius;
      button.style.boxShadow = MINI_SHADOW[guide.look.lift];

      square.appendChild(name);
      square.appendChild(card);
      square.appendChild(button);
      square.addEventListener("click", function () { applyGuide(id); });
      grid.appendChild(square);
    });
  }

  function renderGuides() {
    var guide = guideOf(state.current);
    document.querySelectorAll(".guide").forEach(function (square) {
      var on = square.dataset.guide === state.current.start;
      square.classList.toggle("is-on", on);
      square.setAttribute("aria-checked", on ? "true" : "false");
    });
    document.getElementById("guideCount").textContent = "Set " + (round + 1) + " of " + ROUNDS.length;
    var note = document.getElementById("guideNote");
    var link = document.getElementById("guideLink");
    var showing = ROUNDS[round].indexOf(state.current.start) >= 0;
    if (guide && showing) {
      note.textContent = "Started from " + guide.label + ". " + guide.note;
      link.href = guide.url;
      link.setAttribute("aria-label", "Read " + guide.name);
      link.hidden = false;
    } else {
      note.textContent = "A square is a place to start. Change any bubble after.";
      link.hidden = true;
    }
  }

  function applyGuide(id) {
    var guide = GUIDES[id]; if (!guide) return;
    state.current.start = id; state.current.hallmark = ""; state.current.idea = "";
    state.current.paper = "guide"; state.current.accent = "guide";
    state.current.type = guide.look.type; state.current.starter = "guide:" + id;
    state.current.colors = { paper: guide.paper.bg, surface: guide.paper.surface, ink: guide.paper.ink, muted: guide.paper.muted, accent: guide.accent.hex, chart: (state.current.colors && state.current.colors.chart) || guide.accent.hex };
    state.updatedAt = new Date().toISOString(); persist(); render();
  }

  function hallGenre() {
    var genres = HALLMARK_CATALOG.genres;
    for (var i = 0; i < genres.length; i++) {
      if (genres[i].id === hallUI.genre) return genres[i];
    }
    return genres[0];
  }

  function hallPageCount(genre) {
    return Math.max(1, Math.ceil(genre.themes.length / HALL_PAGE));
  }

  function buildHallGenres() {
    var row = document.getElementById("hallGenres");
    row.textContent = "";
    HALLMARK_CATALOG.genres.forEach(function (genre) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "genre";
      button.dataset.genre = genre.id;
      button.textContent = genre.label;
      button.setAttribute("aria-pressed", "false");
      button.addEventListener("click", function () {
        hallUI.genre = genre.id;
        hallUI.page = 0;
        buildHall();
        renderHall();
      });
      row.appendChild(button);
    });
  }

  function buildHall() {
    var grid = document.getElementById("hallGrid");
    grid.textContent = "";
    var genre = hallGenre();
    var start = hallUI.page * HALL_PAGE;
    genre.themes.slice(start, start + HALL_PAGE).forEach(function (slug) {
      var theme = HALLMARK_CATALOG.themes[slug];
      var square = document.createElement("button");
      square.type = "button";
      square.className = "guide";
      square.dataset.hallmark = slug;
      square.setAttribute("role", "radio");
      square.setAttribute("aria-label", "Hallmark " + theme.label);
      square.style.background = theme.paper.bg;
      square.style.color = theme.paper.ink;
      square.style.fontFamily = theme.font;

      var name = document.createElement("strong");
      name.className = "guide-name";
      name.textContent = theme.label;

      var card = document.createElement("span");
      card.className = "guide-card";
      card.style.background = theme.paper.surface;
      card.style.borderColor = theme.paper.border;
      card.style.borderRadius = theme.radius;
      card.style.boxShadow = theme.shadow;
      var lineOne = document.createElement("i");
      lineOne.style.background = theme.paper.ink;
      var lineTwo = document.createElement("i");
      lineTwo.style.background = theme.paper.muted;
      card.appendChild(lineOne);
      card.appendChild(lineTwo);

      var pill = document.createElement("span");
      pill.className = "guide-btn";
      pill.textContent = "Open";
      pill.style.background = theme.accent.value;
      pill.style.color = theme.accent.on;
      pill.style.borderRadius = theme.look.corners === "round" ? "999px" : theme.radius;
      pill.style.boxShadow = theme.shadow;

      square.appendChild(name);
      square.appendChild(card);
      square.appendChild(pill);
      square.addEventListener("click", function () { applyHallmark(slug); });
      grid.appendChild(square);
    });
    document.getElementById("moreHall").hidden = hallPageCount(genre) < 2;
  }

  function renderHall() {
    var theme = themeOf(state.current);
    var genre = hallGenre();
    document.querySelectorAll(".genre").forEach(function (button) {
      var on = button.dataset.genre === genre.id;
      button.classList.toggle("is-on", on);
      button.setAttribute("aria-pressed", on ? "true" : "false");
    });
    document.querySelectorAll("#hallGrid .guide").forEach(function (square) {
      var on = !!(theme && square.dataset.hallmark === theme.slug);
      square.classList.toggle("is-on", on);
      square.setAttribute("aria-checked", on ? "true" : "false");
    });
    document.getElementById("hallCount").textContent =
      genre.full + " · set " + (hallUI.page + 1) + " of " + hallPageCount(genre);
    var note = document.getElementById("hallNote");
    var link = document.getElementById("hallLink");
    if (theme) {
      var corner = theme.radius === "0px" ? "square corners" : theme.radius + " corners";
      note.textContent = theme.label + ". Paper " + theme.paper.bgHex + ", ink " + theme.paper.inkHex +
        ", accent " + theme.accent.hex + ", " + corner + ", " + theme.face + ".";
      link.href = theme.url;
      link.textContent = "Open " + theme.label;
      link.setAttribute("aria-label", "Open Hallmark’s " + theme.label);
    } else {
      note.textContent = "Fifty themes from Hallmark. A square is a place to start.";
      link.href = "https://www.usehallmark.com/";
      link.textContent = "Open Hallmark";
      link.setAttribute("aria-label", "Open Hallmark");
    }
  }

  function showHallOf(slug) {
    var theme = slug && HALLMARK_CATALOG.themes[slug];
    if (theme) {
      hallUI.genre = theme.genre;
      var index = hallGenre().themes.indexOf(slug);
      hallUI.page = index < 0 ? 0 : Math.floor(index / HALL_PAGE);
    }
    buildHall();
  }

  function applyHallmark(slug) {
    var theme = HALLMARK_CATALOG.themes[slug]; if (!theme) return;
    state.current.hallmark = slug; state.current.start = "phone"; state.current.idea = "";
    state.current.paper = "theme"; state.current.accent = "theme";
    state.current.type = theme.look.type; state.current.starter = "hall:" + slug;
    state.current.colors = { paper: theme.paper.bgHex, surface: theme.paper.surfaceHex, ink: theme.paper.inkHex, muted: theme.paper.mutedHex, accent: theme.accent.hex, chart: (state.current.colors && state.current.colors.chart) || theme.accent.hex };
    state.updatedAt = new Date().toISOString(); persist(); render();
  }

  function syncThemeFont(theme, useFace) {
    var link = document.getElementById("hallmarkFont");
    if (!theme || !useFace || !theme.fontHref) {
      if (link) link.parentNode.removeChild(link);
      if (sample) sample.style.fontFamily = "";
      return;
    }
    if (!link) {
      link = document.createElement("link");
      link.id = "hallmarkFont";
      link.rel = "stylesheet";
      document.head.appendChild(link);
    }
    if (link.getAttribute("href") !== theme.fontHref) link.setAttribute("href", theme.fontHref);
    if (sample) sample.style.fontFamily = theme.font;
  }

  function buildIdeas() {
    var grid = document.getElementById("ideaGrid");
    Object.keys(IDEAS).forEach(function (id) {
      var idea = IDEAS[id];
      var button = document.createElement("button");
      button.type = "button";
      button.className = "idea";
      button.dataset.idea = id;
      button.setAttribute("aria-label", idea.label);
      var skin = id === "sage" ? PAPERS.sage : id === "lamp" ? PAPERS.warm : PAPERS.white;
      button.style.background = skin.bg;
      button.style.color = skin.ink;
      var name = document.createElement("strong");
      name.className = "guide-name";
      name.textContent = idea.label;
      var card = document.createElement("span");
      card.className = "guide-card";
      var pill = document.createElement("span");
      pill.className = "guide-btn";
      pill.textContent = "Open";
      paintIdea(id, card, pill);
      button.appendChild(name);
      button.appendChild(card);
      button.appendChild(pill);
      button.addEventListener("click", function () { applyIdea(id); });
      grid.appendChild(button);
    });
  }

  function paintIdea(id, card, pill) {
    var paper = id === "sage" ? PAPERS.sage : id === "lamp" ? PAPERS.warm : PAPERS.white;
    var accent = id === "orange" ? ACCENTS.orange : id === "lamp" ? ACCENTS.terracotta : null;
    card.style.background = paper.surface;
    card.style.borderColor = paper.border;
    card.style.borderRadius = id === "dial" ? "16px" : "8px";
    if (id === "sage") {
      card.textContent = "";
      card.style.background = paper.bg;
      [0, 1].forEach(function () {
        var dot = document.createElement("i");
        dot.style.background = paper.ink;
        dot.style.width = "46%";
        card.appendChild(dot);
      });
    } else {
      card.textContent = "";
      var line = document.createElement("i");
      line.style.background = paper.ink;
      card.appendChild(line);
    }
    pill.style.background = accent ? accent.hex : paper.ink;
    pill.style.color = accent ? (accent.on || "#ffffff") : paper.bg;
    pill.style.borderRadius = id === "dial" || id === "threads" ? "999px" : "8px";
    if (id === "dial") pill.style.borderRadius = "999px";
  }

  function renderIdeas() {
    document.querySelectorAll(".idea").forEach(function (button) {
      var idea = IDEAS[button.dataset.idea];
      var on = patchMatches(state.current, idea);
      button.classList.toggle("is-on", on);
      button.setAttribute("aria-pressed", on ? "true" : "false");
    });
    var base = document.getElementById("threadsBase");
    var onBase = state.current.start === "threads";
    base.classList.toggle("is-on", onBase);
    base.setAttribute("aria-pressed", onBase ? "true" : "false");
    var note = document.getElementById("ideaNote");
    var link = document.getElementById("ideaLink");
    var idea = ideaOf(state.current);
    if (idea && patchMatches(state.current, idea)) {
      note.textContent = idea.note;
      link.href = idea.url;
      link.hidden = false;
    } else if (onBase) {
      note.textContent = GUIDES.threads.note;
      link.hidden = true;
    } else {
      note.textContent = "A tap changes one thing. The rest of the look stays.";
      link.hidden = true;
    }
  }

  function applyIdea(id) {
    var idea = IDEAS[id];
    Object.keys(idea.patch).forEach(function (key) {
      state.current[key] = idea.patch[key];
    });
    state.current.idea = id; state.current.starter = "idea:" + id; state.current.colors = null;
    state.current.colors = resolvedColors(state.current);
    state.question = Object.keys(idea.patch)[0];
    state.updatedAt = new Date().toISOString();
    persist();
    render();
  }

  function showRoundOf(start) {
    ROUNDS.forEach(function (ids, index) {
      if (ids.indexOf(start) < 0 || index === round) return;
      round = index;
      buildGuides();
    });
  }

  function guideOf(current) {
    return GUIDES[current.start] || null;
  }

  function themeOf(current) {
    if (!current || !current.hallmark || typeof HALLMARK_CATALOG === "undefined") return null;
    return HALLMARK_CATALOG.themes[current.hallmark] || null;
  }

  function withHex(paper) {
    return {
      label: paper.label,
      phrase: paper.phrase,
      bg: paper.bg,
      bgHex: paper.bgHex || paper.bg,
      surface: paper.surface,
      surfaceHex: paper.surfaceHex || paper.surface,
      ink: paper.ink,
      inkHex: paper.inkHex || paper.ink,
      muted: paper.muted,
      mutedHex: paper.mutedHex || paper.muted,
      border: paper.border,
      borderHex: paper.borderHex || paper.border
    };
  }

  function paperOf(current) {
    if (current.colors && current.colors.paper) {
      var c = current.colors;
      return withHex({ label: "Custom", phrase: "custom paper", bg: c.paper, surface: c.surface, ink: c.ink, muted: c.muted, border: c.muted });
    }
    var theme = themeOf(current);
    if (current.paper === "theme" && theme) return withHex(theme.paper);
    var guide = guideOf(current);
    if (current.paper === "guide" && guide) return withHex(guide.paper);
    var paper = PAPERS[current.paper] && current.paper !== "guide" && current.paper !== "theme"
      ? PAPERS[current.paper]
      : PAPERS.warm;
    return withHex(paper);
  }

  function accentOf(current) {
    if (current.colors && current.colors.accent) {
      var c = current.colors;
      return { label: "Custom", phrase: "custom accent", hex: c.accent, hexDisplay: c.accent,
        soft: "color-mix(in srgb, " + c.accent + " 18%, " + c.paper + ")",
        on: luminance(c.accent) > 0.35 ? "#1a120c" : "#ffffff", text: c.accent };
    }
    var theme = themeOf(current);
    var paper = paperOf(current);
    if (current.accent === "theme" && theme) {
      return {
        label: theme.label,
        phrase: theme.label,
        hex: theme.accent.value,
        hexDisplay: theme.accent.hex,
        oklch: theme.accent.value,
        soft: theme.accent.soft,
        on: theme.accent.on,
        text: theme.accent.text
      };
    }
    var guide = guideOf(current);
    if (current.accent === "guide" && guide) {
      return {
        label: guide.label,
        phrase: guide.accent.phrase,
        hex: guide.accent.hex,
        hexDisplay: guide.accent.hex,
        soft: guide.accent.soft,
        on: guide.accent.on,
        text: guide.accent.text || guide.accent.hex
      };
    }
    var accent = ACCENTS[current.accent] && current.accent !== "guide" && current.accent !== "theme"
      ? ACCENTS[current.accent]
      : ACCENTS.terracotta;
    if (current.accent === "ink") {
      return {
        label: accent.label,
        phrase: accent.phrase,
        hex: paper.ink,
        hexDisplay: paper.inkHex,
        soft: paper.border,
        on: paper.bg,
        text: paper.ink
      };
    }
    return {
      label: accent.label,
      phrase: accent.phrase,
      hex: accent.hex,
      hexDisplay: accent.hex,
      soft: accent.soft,
      on: accent.on || "#ffffff",
      text: accent.text || accent.hex
    };
  }

  function hexChannels(hex) {
    if (!hex || hex.charAt(0) !== "#") return null;
    var n = parseInt(hex.slice(1, 7), 16);
    if (!isFinite(n)) return null;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function luminance(hex) {
    var rgb = hexChannels(hex);
    if (!rgb) return 0;
    var lin = rgb.map(function (c) {
      c = c / 255;
      return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  }

  function inkLine(paper, nameTheInk) {
    var hex = paper.inkHex || paper.ink;
    var rgb = hexChannels(hex);
    var level = luminance(hex);
    if (level > 0.62) return "Ink is " + hex + " on the dark paper, and taps are 44px.";
    if (!nameTheInk && rgb && Math.max.apply(null, rgb) - Math.min.apply(null, rgb) < 40 && level < 0.2) {
      return "Ink stays near-black and taps are 44px.";
    }
    return "Ink is " + hex + ", and taps are 44px.";
  }

  function radiusOf(current) {
    if (typeof current.cornerPx === "number") return current.cornerPx + "px";
    var theme = themeOf(current);
    if (theme && current.corners === theme.look.corners) return theme.radius;
    return CORNERS[current.corners].px;
  }

  function cornersPhrase(current) {
    var theme = themeOf(current);
    if (theme && current.corners === theme.look.corners) {
      return theme.radius === "0px" ? "square corners" : theme.radius + " corners";
    }
    return CORNERS[current.corners].phrase;
  }

  function typePhrase(current) {
    var theme = themeOf(current);
    if (theme && current.type === theme.look.type) return theme.face;
    return TYPES[current.type].phrase;
  }

  function shadowOf(current) {
    var theme = themeOf(current);
    if (theme && current.lift === theme.look.lift) return theme.shadow;
    if (current.lift === "none") return "none";
    var lightInk = luminance(paperOf(current).inkHex) > 0.62;
    if (lightInk) {
      return current.lift === "raised"
        ? "0 16px 32px color-mix(in srgb, var(--ink) 28%, transparent)"
        : "0 8px 20px color-mix(in srgb, var(--ink) 16%, transparent)";
    }
    return current.lift === "raised"
      ? "0 16px 32px rgba(44, 28, 18, 0.18)"
      : "0 8px 20px rgba(44, 28, 18, 0.08)";
  }

  function ideaOf(current) {
    return IDEAS[current.idea] || null;
  }

  function patchMatches(current, idea) {
    return Object.keys(idea.patch).every(function (key) {
      return current[key] === idea.patch[key];
    });
  }

  function settleIdea(target) {
    var idea = IDEAS[target.idea];
    if (!idea || !patchMatches(target, idea)) target.idea = "";
  }

  function sameAsBase(current) { return sameLook(current, BASE); }
  function sameLook(a, b) {
    return KEYS.every(function (key) { return a[key] === b[key]; }) &&
      JSON.stringify(a.colors || null) === JSON.stringify(b.colors || null);
  }

  function differences(current) {
    var parts = [];
    var theme = themeOf(current);
    var guide = guideOf(current);
    if (theme) parts.push("started from Hallmark’s " + theme.label);
    else if (guide) parts.push("started from " + guide.name);
    var idea = ideaOf(current);
    if (idea && patchMatches(current, idea)) parts.push("the " + idea.label.toLowerCase() + " idea");
    if (current.paper !== BASE.paper) parts.push(paperOf(current).phrase + (current.paper === "theme" ? "" : " paper"));
    if (current.accent !== BASE.accent) {
      var accent = accentOf(current);
      parts.push((current.accent === "guide" ? accent.phrase : accent.label.toLowerCase()) + " accent");
    }
    if (current.density !== BASE.density) parts.push(DENSITY[current.density].phrase);
    if (current.graph !== BASE.graph) parts.push(GRAPHS[current.graph].phrase);
    if (current.picture !== BASE.picture) parts.push(PICTURES[current.picture].phrase);
    if (current.corners !== BASE.corners) parts.push(cornersPhrase(current));
    if (current.type !== BASE.type) parts.push(typePhrase(current));
    if (current.motion !== BASE.motion) parts.push(MOTION[current.motion].phrase);
    if (current.show !== BASE.show) parts.push(SHOWS[current.show].label.toLowerCase() + " for the facts");
    if (current.spring !== BASE.spring) parts.push(SPRINGS[current.spring].label.toLowerCase() + " spring");
    if (current.lift !== BASE.lift) parts.push(LIFTS[current.lift].sentence.replace(/\.$/, "").toLowerCase());
    return parts;
  }

  function sentenceFor(current) {
    var paper = paperOf(current);
    var accent = accentOf(current);
    var density = DENSITY[current.density];
    var picture = PICTURES[current.picture];
    var theme = themeOf(current);
    var guide = guideOf(current);
    var idea = ideaOf(current);
    var opening = theme
      ? "Start from Hallmark’s " + theme.label + " (" + theme.url + "), then follow these choices where they differ."
      : guide
        ? "Start from " + guide.name + " (" + guide.url + "), then follow these choices where they differ."
        : "Build this in my phone-app style.";
    var oneOff = idea && patchMatches(current, idea)
      ? " One-off from Design Threads (" + idea.url + "): " + idea.sentence
      : "";
    var paperWords = current.paper === "theme"
      ? " Paper is " + paper.phrase + " (" + paper.bgHex + ")."
      : " Paper is " + paper.phrase + ".";
    return opening + paperWords +
      " Accent is " + accent.phrase + " (" + (accent.hexDisplay || accent.hex) + "). " +
      "Use " + density.phrase + ", " + picture.phrase + ", " + cornersPhrase(current) +
      ", and " + typePhrase(current) + ". " +
      inkLine(paper, current.paper === "theme") + " " +
      "Motion is " + MOTION[current.motion].phrase + ". " +
      SHOWS[current.show].sentence + " " +
      SPRINGS[current.spring].sentence + " " +
      LIFTS[current.lift].sentence + oneOff + " " +
      "Keep color, type, and spacing as CSS tokens.";
  }

  function tokenLine(current) {
    var paper = paperOf(current);
    var accent = accentOf(current);
    var theme = themeOf(current);
    var colors = paper.bgHex + " paper · " + (accent.hexDisplay || accent.hex) + " accent · " + radiusOf(current) + " corners";
    if (!theme) return colors;
    return paper.bgHex + " paper · " + paper.inkHex + " ink · " + (accent.hexDisplay || accent.hex) + " accent · " + radiusOf(current) + " corners";
  }

  function colorLines(name, css, hex) {
    var shown = hex || css;
    var lines = name + " " + shown + "\n";
    if (css && shown && css !== shown) lines += name + "-oklch " + css + "\n";
    return lines;
  }

  function copyText(current) {
    var paper = paperOf(current);
    var accent = accentOf(current);
    var guide = guideOf(current);
    var theme = themeOf(current);
    var themeBlock = "";
    if (theme) {
      themeBlock = "hallmark " + theme.label + "\n" +
        "hallmark-url " + theme.url + "\n" +
        "hallmark-paper " + theme.paper.bgHex + "\n" +
        "hallmark-paper-oklch " + theme.paper.bg + "\n" +
        "hallmark-ink " + theme.paper.inkHex + "\n" +
        "hallmark-ink-oklch " + theme.paper.ink + "\n" +
        "hallmark-accent " + theme.accent.hex + "\n" +
        "hallmark-accent-oklch " + theme.accent.value + "\n" +
        "hallmark-face " + theme.face + "\n" +
        "hallmark-radius " + theme.radius + "\n";
    }
    return sentenceFor(current) + "\n\n" +
      themeBlock +
      (guide ? "start " + guide.url + "\n" : "") +
      (ideaOf(current) && patchMatches(current, ideaOf(current)) ? "idea " + ideaOf(current).url + "\n" : "") +
      colorLines("paper", paper.bg, paper.bgHex) +
      colorLines("surface", paper.surface, paper.surfaceHex) +
      colorLines("ink", paper.ink, paper.inkHex) +
      colorLines("muted", paper.muted, paper.mutedHex) +
      colorLines("border", paper.border, paper.borderHex) +
      colorLines("accent", accent.oklch || accent.hex, accent.hexDisplay || accent.hex) +
      "on-accent " + accent.on + "\n" +
      "chart " + ((current.colors && current.colors.chart) || accent.hexDisplay || accent.hex) + "\n" +
      "radius " + radiusOf(current) + "\n" +
      "chips " + current.chipShape + " " + current.chipSize + "\n" +
      "starter " + (current.starter || "custom") + "\n" +
      "density " + current.density + "\n" +
      "edge-padding " + current.edgePad + "px\n" +
      "row-gap " + current.rowGap + "px\n" +
      "font-size " + current.fontSize + "px\n" +
      "heading-scale " + current.headingScale + "%\n" +
      "number-scale " + current.numberScale + "%\n" +
      "graph " + current.graph + "\n" +
      "picture " + current.picture + "\n" +
      "type " + current.type + "\n" +
      (theme && current.type === theme.look.type ? "face " + theme.face + "\n" : "") +
      "motion " + current.motion + "\n" +
      "show " + current.show + "\n" +
      "spring " + current.spring + "\n" +
      "lift " + current.lift + "\n\n" +
      "Locked principles (always): minimal empty space; tight rows; max info in one place; no round bubbles; top/bottom bars never cover content (back, Export, version always accessible)." +
      commentsText();
  }

  function styleLabel() { return autoName(state.current) || "current style"; }
  function commentsText() {
    var keys = Object.keys(state.comments || {}).filter(function (k) { var c = state.comments[k]; return c && (c.fav || c.text); });
    if (!keys.length) return "";
    return "\n\nMy comments / favorites:\n" + keys.sort().map(function (k) {
      var c = state.comments[k];
      return "- " + k + (c.fav ? " ♥" : "") + (c.text ? ": " + c.text : "") + (c.style ? " [" + c.style + "]" : "");
    }).join("\n");
  }
  function renderComments() {
    document.querySelectorAll("[data-mock]").forEach(function (sec) {
      var key = sec.dataset.mock, label = sec.dataset.mockLabel || key;
      var head = sec.querySelector(".mock-sec-head"); if (!head) return;
      var c = (state.comments && state.comments[key]) || {};
      var heart = head.querySelector(".mock-heart"), bubble = head.querySelector(".mock-comment-btn");
      if (!heart) {
        heart = document.createElement("button"); heart.type = "button"; heart.className = "mock-heart"; heart.textContent = "♥";
        heart.setAttribute("aria-label", "Favorite " + label);
        heart.addEventListener("click", function () {
          var cur = state.comments[key] || {}; cur.fav = !cur.fav; cur.style = styleLabel(); cur.updatedAt = new Date().toISOString();
          state.comments[key] = cur; persist(); renderComments();
        });
        bubble = document.createElement("button"); bubble.type = "button"; bubble.className = "mock-comment-btn"; bubble.textContent = "💬";
        bubble.setAttribute("aria-label", "Comment on " + label);
        bubble.addEventListener("click", function () { toggleCommentEditor(sec, key, label); });
        head.appendChild(heart); head.appendChild(bubble);
      }
      heart.classList.toggle("is-on", !!c.fav);
      bubble.classList.toggle("has-note", !!c.text);
      bubble.textContent = c.text ? "💬•" : "💬";
      var note = sec.querySelector(".mock-note");
      if (c.text && !note) { note = document.createElement("p"); note.className = "mock-note"; sec.appendChild(note); }
      if (note) { note.textContent = c.text ? "💬 " + c.text : ""; note.hidden = !c.text; }
    });
    var list = document.getElementById("commentList");
    if (list) {
      var keys = Object.keys(state.comments || {}).filter(function (k) { var c = state.comments[k]; return c && (c.fav || c.text); });
      list.innerHTML = keys.length ? "<b>My comments</b>" + keys.sort().map(function (k) {
        var c = state.comments[k];
        return "<span>" + k.replace(/</g, "&lt;") + (c.fav ? " ♥" : "") + (c.text ? ": " + c.text.replace(/</g, "&lt;") : "") + "</span>";
      }).join("") : "";
    }
  }
  function toggleCommentEditor(sec, key, label) {
    var old = sec.querySelector(".mock-editor");
    if (old) { old.remove(); return; }
    var ed = document.createElement("div"); ed.className = "mock-editor";
    var ta = document.createElement("textarea"); ta.rows = 2; ta.maxLength = 500;
    ta.placeholder = "Comment on " + label + " in this style…";
    ta.value = (state.comments[key] && state.comments[key].text) || "";
    var save = document.createElement("button"); save.type = "button"; save.textContent = "Save comment";
    var clear = document.createElement("button"); clear.type = "button"; clear.textContent = "Clear";
    var close = document.createElement("button"); close.type = "button"; close.textContent = "✕"; close.setAttribute("aria-label", "Close comment editor");
    save.addEventListener("click", function () {
      var cur = state.comments[key] || {}; cur.text = ta.value.trim(); cur.style = styleLabel(); cur.updatedAt = new Date().toISOString();
      state.comments[key] = cur; persist(); ed.remove(); renderComments();
    });
    clear.addEventListener("click", function () { ta.value = ""; save.click(); });
    close.addEventListener("click", function () { ed.remove(); });
    ed.appendChild(ta); ed.appendChild(save); ed.appendChild(clear); ed.appendChild(close);
    sec.appendChild(ed); ta.focus();
  }

  function render() {
    var current = state.current;
    var paper = paperOf(current);
    var accent = accentOf(current);
    var apSkin = document.getElementById("appPreviewSkin");
    var skin = apSkin || sample;
    if (skin) {
      ["paper","accent","density","graph","picture","corners","type","motion","show","spring","lift"].forEach(function (k) { skin.dataset[k] = current[k]; });
      skin.dataset.scheme = luminance(paper.inkHex) > 0.62 ? "dark" : "light";
      var vars = {
        "--bg": paper.bg, "--surface": paper.surface, "--ink": paper.ink,
        "--muted": paper.muted, "--border": paper.border, "--accent": accent.hex,
        "--accent-soft": accent.soft, "--on-accent": accent.on, "--accent-text": accent.text,
        "--radius": radiusOf(current),
        "--chart": (current.colors && current.colors.chart) || accent.hex,
        "--chip-radius": current.chipShape === "soft" ? "8px" : "3px",
        "--chip-h": current.chipSize === "m" ? "34px" : "27px",
        "--card-shadow": shadowOf(current),
        "--edge-pad": current.edgePad + "px",
        "--row-gap": current.rowGap + "px",
        "--mock-font": current.fontSize + "px",
        "--heading-scale": String(current.headingScale / 100),
        "--number-scale": String((current.numberScale || 100) / 100)
      };
      Object.keys(vars).forEach(function (n) { skin.style.setProperty(n, vars[n]); });
      if (sample && sample !== skin) {
        Object.keys(vars).forEach(function (n) { sample.style.setProperty(n, vars[n]); });
        ["paper","accent","density","graph","picture","corners","type","motion","show","spring","lift","scheme"].forEach(function (k) { sample.dataset[k] = skin.dataset[k]; });
      }
    }
    var theme0 = themeOf(current);
    syncThemeFont(theme0, !!(theme0 && current.type === theme0.look.type));
    if (apSkin && sample) apSkin.style.fontFamily = sample.style.fontFamily || "";

    renderChoices();
    renderStarters();
    renderEdit();
    renderSliders();

    renderList();
    renderLooks();
    renderThemes();
    renderComments();
    if (window.StyleLayouts && document.getElementById("layoutStage")) StyleLayouts.refresh();
  }

  function applyLook(look) {
    KEYS.forEach(function (key) { state.current[key] = look[key]; });
    state.current.colors = look.colors ? Object.assign({}, look.colors) : null;
    activeThemeId = look.id;
    state.updatedAt = new Date().toISOString();
    persist();
    render();
  }

  function themeTarget() {
    var found = null;
    state.looks.forEach(function (look) {
      if (look.id === activeThemeId) found = look;
    });
    if (found) return found;
    state.looks.forEach(function (look) {
      if (!found && sameLook(look, state.current)) found = look;
    });
    return found;
  }

  function renderThemes() {
    var row = document.getElementById("themeRow");
    if (!row) return;
    row.textContent = "";
    var phoneChip = document.createElement("button");
    phoneChip.type = "button";
    phoneChip.className = "theme-chip" + (sameAsBase(state.current) ? " is-on" : "");
    phoneChip.textContent = "Habits 2.0";
    phoneChip.addEventListener("click", function () { state.current = cloneBase(); activeThemeId = ""; state.updatedAt = new Date().toISOString(); persist(); render(); });
    row.appendChild(phoneChip);
    state.looks.forEach(function (look) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "theme-chip" + (sameLook(look, state.current) ? " is-on" : "");
      button.setAttribute("role", "listitem");
      button.setAttribute("aria-pressed", sameLook(look, state.current) ? "true" : "false");
      var swatch = document.createElement("i");
      swatch.style.background = accentOf(look).hex;
      button.appendChild(swatch);
      button.appendChild(document.createTextNode(look.name));
      var paper = paperOf(look);
      button.style.background = paper.bg;
      button.style.color = paper.ink;
      button.addEventListener("click", function () { applyLook(look); });
      row.appendChild(button);
    });
  }

  function dotMark(kind) {
    var mark = document.createElement("span");
    mark.className = "mark mark-" + kind;
    mark.setAttribute("aria-hidden", "true");
    mark.textContent = kind === "yes" ? "✓" : kind === "mid" ? "◐" : "✗";
    return mark;
  }

  function checkMark(on) {
    var tick = document.createElement("span");
    tick.className = "tick" + (on ? " on" : "");
    tick.setAttribute("aria-hidden", "true");
    return tick;
  }

  function dotRow(bits, className) {
    var row = document.createElement("span");
    row.className = className;
    row.setAttribute("aria-hidden", "true");
    bits.forEach(function (bit) {
      var cell = document.createElement("i");
      if (bit) cell.className = "on";
      row.appendChild(cell);
    });
    return row;
  }

  function usesDrag(motion) {
    return motion === "drag" || motion === "both";
  }

  function renderList() {
    var list = document.getElementById("sampleList");
    if (!list) return;
    var dragOn = usesDrag(state.current.motion);
    list.textContent = "";
    order.forEach(function (id) {
      var item = ROWS[id];
      var li = document.createElement("li");
      li.dataset.id = id;
      var grip = document.createElement("span");
      grip.className = "grip";
      grip.setAttribute("aria-hidden", "true");
      var show = state.current.show;
      var name = document.createElement("span");
      name.className = "row-name";
      name.textContent = show === "lines" ? item.line : item.name;
      li.appendChild(grip);
      if (show === "checks") li.appendChild(checkMark(item.check));
      if (show === "dots") li.appendChild(dotMark(item.mark));
      li.appendChild(name);
      if (show === "status") {
        var meta = document.createElement("em");
        meta.textContent = item.meta;
        li.appendChild(meta);
      }
      if (show === "week") li.appendChild(dotRow(item.week, "week"));
      if (show === "hours") li.appendChild(dotRow(item.hours, "slots"));
      if (dragOn) li.addEventListener("pointerdown", startDrag);
      list.appendChild(li);
    });
  }

  function startDrag(event) {
    if (event.button != null && event.button !== 0) return;
    if (!usesDrag(state.current.motion)) return;
    var li = event.currentTarget;
    var list = li.parentNode;
    var grab = event.clientY - li.getBoundingClientRect().top;
    li.setPointerCapture(event.pointerId);
    event.preventDefault();

    function follow(pointerY) {
      var children = Array.prototype.slice.call(list.children);
      var current = children.indexOf(li);
      var y = pointerY - list.getBoundingClientRect().top;
      var target = children.length - 1;
      var acc = 0;
      for (var i = 0; i < children.length; i++) {
        var height = children[i].offsetHeight;
        if (y < acc + height / 2) {
          target = i;
          break;
        }
        acc += height;
      }
      if (target !== current) {
        var ref = children[target];
        if (target > current) list.insertBefore(li, ref.nextSibling);
        else list.insertBefore(li, ref);
      }
      var before = 0;
      Array.prototype.forEach.call(list.children, function (node) {
        if (node === li) return;
        if (node.compareDocumentPosition(li) & Node.DOCUMENT_POSITION_FOLLOWING) before += node.offsetHeight;
      });
      var nextTop = list.getBoundingClientRect().top + before;
      li.style.transform = "translateY(" + (pointerY - grab - nextTop) + "px)";
      li.classList.add("is-dragging");
    }

    function move(e) {
      if (e.pointerId !== event.pointerId) return;
      follow(e.clientY);
    }
    function end(e) {
      if (e.pointerId !== event.pointerId) return;
      li.removeEventListener("pointermove", move);
      li.removeEventListener("pointerup", end);
      li.removeEventListener("pointercancel", end);
      li.style.transform = "";
      li.classList.remove("is-dragging");
      order = Array.prototype.map.call(list.children, function (node) { return node.dataset.id; });
    }
    li.addEventListener("pointermove", move);
    li.addEventListener("pointerup", end);
    li.addEventListener("pointercancel", end);
  }

  function renderLooks() {
    if (!lookList) return;
    lookList.textContent = "";

    var phone = document.createElement("div");
    phone.className = "phone-apps";
    var phoneBtn = document.createElement("button");
    phoneBtn.type = "button";
    phoneBtn.className = "look" + (sameAsBase(state.current) ? " is-on" : "");
    phoneBtn.textContent = "Habits 2.0";
    phoneBtn.addEventListener("click", function () {
      state.current = cloneBase();
      state.updatedAt = new Date().toISOString();
      persist();
      render();
    });
    phone.appendChild(phoneBtn);
    lookList.appendChild(phone);

    state.looks.forEach(function (look) {
      var row = document.createElement("div");
      row.className = "look-row";

      var load = document.createElement("button");
      load.type = "button";
      load.className = "look" + (sameLook(look, state.current) ? " is-on" : "");
      load.textContent = look.name;
      load.addEventListener("click", function () { applyLook(look); });

      var remove = document.createElement("button");
      remove.type = "button";
      remove.className = "look-x";
      remove.setAttribute("aria-label", "Delete " + look.name);
      remove.textContent = "×";
      remove.addEventListener("click", function () {
        state.looks = state.looks.filter(function (item) { return item.id !== look.id; });
        state.updatedAt = new Date().toISOString();
        persist();
        render();
      });

      row.appendChild(load);
      row.appendChild(remove);
      lookList.appendChild(row);
    });
  }

  function autoName(current) {
    var theme = themeOf(current);
    var guide = guideOf(current);
    var idea = ideaOf(current);
    var parts = [];
    if (theme) parts.push(theme.label);
    else if (guide) parts.push(guide.label);
    if (idea && patchMatches(current, idea)) parts.push(idea.label);
    if (current.paper !== "guide" && current.paper !== "theme" && !(idea && idea.patch.paper)) parts.push(paperOf(current).label);
    if (current.accent !== "guide" && current.accent !== "theme" && !(idea && idea.patch.accent)) parts.push(accentOf(current).label);
    return parts.join(" · ");
  }

  function saveLook(nameOverride) {
    var source = typeof nameOverride === "string" ? nameOverride : lookName.value;
    var name = source.replace(/\s+/g, " ").trim().slice(0, 40);
    if (!name) name = autoName(state.current);
    var existing = null;
    state.looks.forEach(function (look) {
      if (look.name.toLowerCase() === name.toLowerCase()) existing = look;
    });
    var next = Object.assign({
      id: existing ? existing.id : Date.now().toString(36),
      name: name,
      savedAt: new Date().toISOString()
    }, state.current);
    next.colors = state.current.colors ? Object.assign({}, state.current.colors) : null;
    if (existing) {
      state.looks = state.looks.map(function (look) {
        return look.id === existing.id ? next : look;
      });
    } else {
      state.looks = state.looks.concat(next).slice(-24);
    }
    activeThemeId = next.id;
    if (typeof nameOverride !== "string") lookName.value = "";
    state.updatedAt = new Date().toISOString();
    persist();
    render();
    copyStatus.textContent = "Saved “" + name + "”.";
  }

  function copyStyle() {
    var text = copyText(state.current);
    function done() {
      copyStatus.textContent = "Copied. Paste it at the start of a design chat.";
      window.clearTimeout(copyTimer);
      copyTimer = window.setTimeout(function () { copyStatus.textContent = ""; }, 2500);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () {
        fallbackCopy(text, done);
      });
      return;
    }
    fallbackCopy(text, done);
  }

  function fallbackCopy(text, done) {
    var area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.left = "-999px";
    document.body.appendChild(area);
    area.select();
    try { document.execCommand("copy"); } catch (e) { /* the sentence is still on screen */ }
    document.body.removeChild(area);
    done();
  }

  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        version: 1,
        app: "style-lab",
        updatedAt: state.updatedAt,
        current: state.current,
        question: state.question,
        looks: state.looks,
        comments: state.comments,
        layoutFavs: state.layoutFavs,
        layoutViewFavs: state.layoutViewFavs,
        layoutView: state.layoutView,
        layoutData: state.layoutData === "bench" ? "bench" : "habits",
        themesSeeded: state.themesSeeded === true
      }));
    } catch (e) { /* private mode can refuse storage */ }
  }

  function load() {
    var empty = {
      updatedAt: new Date().toISOString(),
      question: "paper",
      current: Object.assign({}, BASE),
      looks: [],
      comments: {},
      layoutFavs: [],
      layoutViewFavs: [],
      layoutView: "scroll",
      layoutData: "habits",
      themesSeeded: false
    };
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) {
        seededThemes = true;
        return normalize(empty);
      }
      var parsed = JSON.parse(raw);
      if (!parsed.themesSeeded) seededThemes = true;
      return normalize(parsed) || empty;
    } catch (e) {
      return empty;
    }
  }

  // A guide's paper and accent only mean something while that guide is the start.
  // A Hallmark theme's paper and accent only mean something while that theme is selected.
  function settleStart(target, start) {
    target.start = GUIDES[start] ? start : "phone";
    if (target.start !== "phone") target.hallmark = "";
    if (target.start !== "phone") return;
    if (target.paper === "guide") target.paper = BASE.paper;
    if (target.accent === "guide") target.accent = BASE.accent;
  }

  function settleHallmark(target, slug) {
    if (target.start !== "phone") target.hallmark = "";
    else target.hallmark = themeOf({ hallmark: slug }) ? slug : "";
    if (!target.hallmark) {
      if (target.paper === "theme") target.paper = BASE.paper;
      if (target.accent === "theme") target.accent = BASE.accent;
    }
  }

  function normalize(data) {
    if (!data || typeof data !== "object") return null;
    var current = Object.assign({}, BASE);
    GROUPS.forEach(function (group) {
      var value = data.current && data.current[group.id];
      if (group.book[value]) current[group.id] = value;
    });
    settleStart(current, data.current && data.current.start);
    settleHallmark(current, data.current && data.current.hallmark);
    current.idea = data.current && IDEAS[data.current.idea] ? data.current.idea : "";
    settleIdea(current);
    cleanExtra(current, data.current);
    var legacyLooks = [].concat(Array.isArray(data.looks) ? data.looks : [], Array.isArray(data.themes) ? data.themes : [], Array.isArray(data.savedLooks) ? data.savedLooks : [], Array.isArray(data.styles) ? data.styles : []);
    var looks = legacyLooks.map(function (look) {
      if (!look || typeof look.name !== "string" || !look.name.trim()) return null;
      var clean = {
        id: String(look.id || Date.now().toString(36)),
        name: look.name.replace(/\s+/g, " ").trim().slice(0, 40),
        savedAt: typeof look.savedAt === "string" ? look.savedAt : new Date().toISOString()
      };
      GROUPS.forEach(function (group) {
        clean[group.id] = group.book[look[group.id]] ? look[group.id] : BASE[group.id];
      });
      settleStart(clean, look.start);
      settleHallmark(clean, look.hallmark);
      clean.idea = IDEAS[look.idea] ? look.idea : "";
      settleIdea(clean);
      cleanExtra(clean, look);
      return clean.name ? clean : null;
    }).filter(Boolean);
    // v18 one save: dedupe merged themes/looks by name, newest wins, no data loss
    var byName = {};
    looks.forEach(function (look) {
      var k = look.name.toLowerCase();
      if (!byName[k] || String(look.savedAt) >= String(byName[k].savedAt)) byName[k] = look;
    });
    looks = Object.keys(byName).map(function (k) { return byName[k]; }).slice(-24);
    if (data.themesSeeded !== true) {
      var have = {};
      looks.forEach(function (look) { have[look.id] = 1; });
      var seeds = THEME_SEEDS.filter(function (seed) { return !have[seed.id]; }).map(function (seed) {
        var clean = {
          id: seed.id,
          name: seed.name,
          savedAt: "2026-12-11T00:00:00.000Z"
        };
        GROUPS.forEach(function (group) {
          clean[group.id] = group.book[seed[group.id]] ? seed[group.id] : BASE[group.id];
        });
        settleStart(clean, seed.start);
        settleHallmark(clean, seed.hallmark);
        clean.idea = IDEAS[seed.idea] ? seed.idea : "";
        settleIdea(clean);
        cleanExtra(clean, seed);
        return clean;
      });
      looks = seeds.concat(looks).slice(0, 24);
    }
    return {
      updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : new Date().toISOString(),
      question: groupById(data.question).id,
      current: current,
      looks: looks,
      comments: (function () {
        var out = {};
        var src = data.comments && typeof data.comments === "object" ? data.comments : {};
        Object.keys(src).slice(0, 200).forEach(function (k) {
          var c = src[k]; if (!c || typeof c !== "object") return;
          out[String(k).slice(0, 80)] = { fav: c.fav === true, text: String(c.text || "").slice(0, 500), style: String(c.style || "").slice(0, 80), updatedAt: String(c.updatedAt || "") };
        });
        return out;
      })(),
      themesSeeded: true,
      layoutData: data.layoutData === "bench" ? "bench" : "habits",
      layoutFavs: (function () {
        var favs = window.StyleLayouts ? StyleLayouts.cleanFavs(data.layoutFavs) : [];
        if ((data.layoutFavs || []).some(function (id) { return String(id).indexOf("split:") === 0; })) droppedSplit = true;
        return favs;
      })(),
      layoutViewFavs: (function () {
        var favs = window.StyleLayouts ? StyleLayouts.cleanViewFavs(data.layoutViewFavs) : [];
        if ((data.layoutViewFavs || []).indexOf("split") >= 0) droppedSplit = true;
        return favs;
      })(),
      layoutView: (function () {
        var id = data.layoutView === "split" ? "thin" : data.layoutView;
        if (data.layoutView === "split") droppedSplit = true;
        return window.StyleLayouts && StyleLayouts.views[id] ? id : "scroll";
      })()
    };
  }
  function cloneBase() { var b = Object.assign({}, BASE); b.colors = Object.assign({}, HABITS2_COLORS); return b; }
  function validHex(v) { return typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v) ? v.toLowerCase() : null; }
  function cleanExtra(target, src) {
    src = src || {};
    if ([0,4,8,12].indexOf(src.cornerPx) >= 0) target.cornerPx = src.cornerPx;
    else {
      var th = themeOf(target), r = th ? parseInt(th.radius, 10) : NaN;
      target.cornerPx = isFinite(r) ? (r === 0 ? 0 : r <= 6 ? 4 : r <= 10 ? 8 : 12)
        : ({ sharp:0, small:8, soft:12, round:12 }[target.corners] != null ? { sharp:0, small:8, soft:12, round:12 }[target.corners] : 8);
    }
    target.chipShape = src.chipShape === "soft" ? "soft" : "square";
    target.chipSize = src.chipSize === "m" ? "m" : "s";
    target.starter = typeof src.starter === "string" ? src.starter.slice(0, 60) : "custom";
    SLIDERS.forEach(function (s) {
      var v = Math.round(Number(src[s[0]]));
      target[s[0]] = isFinite(v) ? Math.min(s[2], Math.max(s[1], v)) : BASE[s[0]];
    });
    var c = src.colors, out = null;
    if (c && typeof c === "object") {
      out = {};
      ["paper","surface","ink","muted","accent","chart"].forEach(function (k) { out[k] = validHex(c[k]); });
      if (!out.paper || !out.accent) out = null;
      else { out.surface = out.surface || out.paper; out.ink = out.ink || "#111111"; out.muted = out.muted || out.ink; out.chart = out.chart || out.accent; }
    }
    target.colors = out;
  }
  function resolvedColors(current) {
    var p = paperOf(current), a = accentOf(current);
    return { paper: validHex(p.bgHex) || "#f4ebe3", surface: validHex(p.surfaceHex) || "#fffaf6",
      ink: validHex(p.inkHex) || "#2c1c12", muted: validHex(p.mutedHex) || "#7a6456",
      accent: validHex(a.hexDisplay || a.hex) || "#c2410c",
      chart: (current.colors && validHex(current.colors.chart)) || validHex(a.hexDisplay || a.hex) || "#ff8a3d" };
  }
  function buildEdit() {
    var rows = document.getElementById("colorRows"); if (!rows) return;
    COLOR_FIELDS.forEach(function (f) {
      var row = document.createElement("label"); row.className = "color-row";
      var name = document.createElement("span"); name.textContent = f[1];
      var picker = document.createElement("input"); picker.type = "color"; picker.dataset.color = f[0];
      picker.setAttribute("aria-label", f[1] + " color");
      var hex = document.createElement("input"); hex.type = "text"; hex.dataset.hex = f[0];
      hex.maxLength = 7; hex.spellcheck = false; hex.setAttribute("aria-label", f[1] + " hex");
      function setColor(v) {
        v = validHex(v); if (!v) return;
        if (!state.current.colors) state.current.colors = resolvedColors(state.current);
        state.current.colors[f[0]] = v; state.current.starter = "custom";
        state.updatedAt = new Date().toISOString(); persist(); render();
      }
      picker.addEventListener("input", function () { setColor(picker.value); });
      hex.addEventListener("change", function () { setColor(hex.value.charAt(0) === "#" ? hex.value : "#" + hex.value); });
      row.appendChild(name); row.appendChild(picker); row.appendChild(hex); rows.appendChild(row);
    });
    var ctl = document.getElementById("editControls"); if (!ctl) { renderEdit(); return; }
    var groups = [
      ["Tightness", "density", [["max","Max-tight"],["tight","Tight"],["cozy","Cozy"]]],
      ["Corners", "cornerPx", [[0,"0"],[4,"4"],[8,"8"],[12,"12"]]],
      ["Chips", "chipShape", [["square","Square"],["soft","Soft"]]],
      ["Chip size", "chipSize", [["s","S"],["m","M"]]],
      ["Font", "type", [["system","System"],["serif","Serif"],["rounded","Rounded"],["mono","Mono"],["condensed","Condensed"]]],
      ["Graph", "graph", [["line","Line"],["bars","Bars"],["dots","Dots"],["area","Area"]]]
    ];
    groups.forEach(function (g) {
      var row = document.createElement("div"); row.className = "ctl-row";
      var name = document.createElement("span"); name.className = "ctl-name"; name.textContent = g[0]; row.appendChild(name);
      g[2].forEach(function (opt) {
        var b = document.createElement("button"); b.type = "button"; b.className = "ctl-chip";
        b.dataset.ctl = g[1]; b.dataset.value = String(opt[0]); b.textContent = opt[1];
        if (g[1] === "type") b.style.fontFamily = FONTS[opt[0]];
        b.addEventListener("click", function () {
          state.current[g[1]] = opt[0];
          if (g[1] === "density") {
            var preset = { max: [4, 3], tight: [6, 5], cozy: [11, 9] }[opt[0]];
            if (preset) { state.current.edgePad = preset[0]; state.current.rowGap = preset[1]; }
          }
          if (g[1] === "cornerPx") state.current.corners = opt[0] === 0 ? "sharp" : opt[0] <= 8 ? "small" : "soft";
          state.updatedAt = new Date().toISOString(); persist(); render();
        });
        row.appendChild(b);
      });
      ctl.appendChild(row);
    });
  }
  function renderEdit() {
    var colors = resolvedColors(state.current);
    document.querySelectorAll("[data-color]").forEach(function (input) {
      if (document.activeElement !== input) input.value = colors[input.dataset.color];
    });
    document.querySelectorAll("[data-hex]").forEach(function (input) {
      if (document.activeElement !== input) input.value = colors[input.dataset.hex];
    });
    document.querySelectorAll(".ctl-chip").forEach(function (b) {
      var on = String(state.current[b.dataset.ctl]) === b.dataset.value;
      b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }
  function buildSliders() {
    document.querySelectorAll("[data-slider]").forEach(function (input) {
      input.addEventListener("input", function () {
        var key = input.dataset.slider;
        state.current[key] = Math.round(Number(input.value));
        state.updatedAt = new Date().toISOString(); persist(); render();
      });
    });
  }
  function renderSliders() {
    SLIDERS.forEach(function (s) {
      var input = document.querySelector('[data-slider="' + s[0] + '"]');
      var out = document.querySelector('[data-slider-out="' + s[0] + '"]');
      if (input && document.activeElement !== input) input.value = state.current[s[0]];
      if (out) out.textContent = state.current[s[0]] + s[3];
    });
  }
  function starterList() {
    var list = [{ id: "habits2", label: "Habits 2.0", font: FONTS.system, colors: HABITS2_COLORS,
      apply: function () { state.current = cloneBase(); } }];
    Object.keys(GUIDES).forEach(function (id) {
      var g = GUIDES[id];
      list.push({ id: "guide:" + id, label: g.label, font: FONTS[g.look.type],
        colors: { paper: g.paper.bg, surface: g.paper.surface, ink: g.paper.ink, muted: g.paper.muted, accent: g.accent.hex },
        apply: function () { applyGuide(id); } });
    });
    Object.keys(IDEAS).forEach(function (id) {
      var skin = id === "sage" ? PAPERS.sage : id === "lamp" ? PAPERS.warm : PAPERS.white;
      list.push({ id: "idea:" + id, label: IDEAS[id].label, font: FONTS.system,
        colors: { paper: skin.bg, surface: skin.surface, ink: skin.ink, accent: id === "orange" ? ACCENTS.orange.hex : ACCENTS.terracotta.hex },
        apply: function () { applyIdea(id); } });
    });
    if (typeof HALLMARK_CATALOG !== "undefined") {
      HALLMARK_CATALOG.genres.forEach(function (genre) {
        genre.themes.forEach(function (slug) {
          var t = HALLMARK_CATALOG.themes[slug]; if (!t) return;
          list.push({ id: "hall:" + slug, label: t.label, font: t.font,
            colors: { paper: t.paper.bgHex, surface: t.paper.surfaceHex, ink: t.paper.inkHex, muted: t.paper.mutedHex, accent: t.accent.hex },
            apply: function () { applyHallmark(slug); } });
        });
      });
    }
    return list;
  }
  function starterPageCount() { return Math.max(1, Math.ceil(starterList().length / STARTER_PAGE)); }
  function buildStarters() {
    var grid = document.getElementById("starterGrid"); if (!grid) return;
    var list = starterList();
    if (starterPage >= starterPageCount()) starterPage = 0;
    grid.textContent = "";
    list.slice(starterPage * STARTER_PAGE, starterPage * STARTER_PAGE + STARTER_PAGE).forEach(function (s) {
      var tile = document.createElement("button"); tile.type = "button"; tile.className = "starter-tile";
      tile.dataset.starter = s.id; tile.setAttribute("role", "radio"); tile.setAttribute("aria-label", s.label + " starter");
      tile.style.background = s.colors.paper; tile.style.color = s.colors.ink; tile.style.fontFamily = s.font;
      var name = document.createElement("strong"); name.textContent = s.label; tile.appendChild(name);
      // mini example: a tiny card in this starter's colors/font, not just bars
      var mini = document.createElement("span"); mini.className = "starter-mini";
      mini.style.background = s.colors.surface || s.colors.paper;
      var miniTitle = document.createElement("span"); miniTitle.className = "mini-title";
      miniTitle.textContent = "Today"; miniTitle.style.color = s.colors.ink;
      var miniNum = document.createElement("span"); miniNum.className = "mini-num";
      miniNum.textContent = "37.7k"; miniNum.style.color = s.colors.ink;
      var miniRow = document.createElement("span"); miniRow.className = "mini-row";
      var miniDot = document.createElement("i"); miniDot.style.background = s.colors.accent;
      var miniText = document.createElement("span"); miniText.textContent = "Push-ups · 20";
      miniText.style.color = s.colors.muted || s.colors.ink;
      miniRow.appendChild(miniDot); miniRow.appendChild(miniText);
      var miniBtn = document.createElement("span"); miniBtn.className = "mini-btn";
      miniBtn.textContent = "+5"; miniBtn.style.background = s.colors.accent;
      miniBtn.style.color = luminance(s.colors.accent) > 0.35 ? "#1a120c" : "#ffffff";
      mini.appendChild(miniTitle); mini.appendChild(miniNum);
      mini.appendChild(miniRow); mini.appendChild(miniBtn);
      tile.appendChild(mini);
      tile.addEventListener("click", function () {
        s.apply(); state.updatedAt = new Date().toISOString(); persist(); render();
      });
      grid.appendChild(tile);
    });
    document.getElementById("starterCount").textContent = (starterPage + 1) + "/" + starterPageCount();
    var dots = document.getElementById("starterDots"); dots.textContent = "";
    for (var p = 0; p < starterPageCount(); p++) {
      (function (page) {
        var d = document.createElement("button"); d.type = "button"; d.className = "starter-dot" + (page === starterPage ? " is-on" : "");
        d.setAttribute("aria-label", "Starter page " + (page + 1));
        d.addEventListener("click", function () { starterPage = page; buildStarters(); renderStarters(); });
        dots.appendChild(d);
      })(p);
    }
    renderStarters();
  }
  function renderStarters() {
    document.querySelectorAll(".starter-tile").forEach(function (tile) {
      var on = tile.dataset.starter === state.current.starter;
      tile.classList.toggle("is-on", on); tile.setAttribute("aria-checked", on ? "true" : "false");
    });
  }

})();
