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
    chartHeight: 100, lineWidth: 2, dotSize: 2, barGap: 30, smoothing: 0, plotRadius: 8,
    gridlines: "on", axisLabels: "on", legendPos: "bottom",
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
  var SLIDERS = [["edgePad",0,16,"px"],["rowGap",0,16,"px"],["fontSize",11,19,"px"],["headingScale",80,140,"%"],["numberScale",70,150,"%"],["chartHeight",60,170,"%"],["lineWidth",1,5,""],["dotSize",0,5,""],["barGap",0,80,"%"],["smoothing",0,100,"%"],["plotRadius",0,16,"px"]];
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
  var KEYS = GROUPS.map(function (group) { return group.id; }).concat(["start", "idea", "hallmark", "cornerPx", "chipShape", "chipSize", "starter", "edgePad", "rowGap", "fontSize", "headingScale", "numberScale", "chartHeight", "lineWidth", "dotSize", "barGap", "smoothing", "plotRadius", "gridlines", "axisLabels", "legendPos"]);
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

  var REVISION_SEED = [{"id": "rev-2026-12-13-habits-rows", "section": "habits:rows", "label": "Daily rows", "date": "2026-12-13", "style": "Custom · Custom", "fav": false, "text": "", "commentUpdatedAt": "2026-12-13T04:59:24.825Z", "changed": false, "changes": ["No change — kept as-is"], "then": "Push-ups · 20 +5 / Squats · 5 +5", "now": "Same tight daily rows", "reviewed": false, "history": [], "updatedAt": "2026-12-13T04:59:24.825Z"}, {"id": "rev-2026-12-13-habits-bento", "section": "habits:bento", "label": "Bento · all graphs at once", "date": "2026-12-13", "style": "Hum", "fav": true, "text": "This is like ideal. So much information. Next level would be having a small graph builder so you can view the data any way you want and arrange thes grid.", "commentUpdatedAt": "2026-12-13T12:24:30.893Z", "changed": true, "changes": ["Habits 2.0 v10: + Graph builder on Bento", "⇅ Arrange: move ◀▶, half/full width, persisted"], "then": "Bento minis, no builder / arrange", "now": "+ Graph builder · ⇅ Arrange · bento minis", "reviewed": false, "history": [], "updatedAt": "2026-12-13T12:24:30.893Z"}, {"id": "rev-2026-12-13-dates-slider", "section": "dates:slider", "label": "Slider card", "date": "2026-12-13", "style": "Hum", "fav": true, "text": "Love this, there’s space to add a tight “happy hour now [time] [menu link]” in one row. If I press it should open to an expanded card with previous comments, the location on the map. If it’s close to a place we’ve been to before it can say “near xyz” on first open and second open on card view.", "commentUpdatedAt": "2026-12-13T12:29:15.422Z", "changed": true, "changes": ["Coffee v59: 🍻 Happy hour now row + menu link", "Press → expanded notes/map", "📍 Near visited place: 1st press banner, 2nd opens that card"], "then": "Slider card, no happy-hour row", "now": "🍻 Happy hour now 4–6 · menu ↗ · 📍 Near …", "reviewed": false, "history": [], "updatedAt": "2026-12-13T12:29:15.422Z"}, {"id": "rev-2026-12-13-dates-rows", "section": "dates:rows", "label": "Place rows", "date": "2026-12-13", "style": "Hum", "fav": true, "text": "", "commentUpdatedAt": "2026-12-13T12:24:50.630Z", "changed": false, "changes": ["No change — ♥ kept"], "then": "Place rows", "now": "Same place rows ♥", "reviewed": false, "history": [], "updatedAt": "2026-12-13T12:24:50.630Z"}, {"id": "rev-2026-12-13-grocery-favorites", "section": "grocery:favorites", "label": "Favorites rows", "date": "2026-12-13", "style": "Hum", "fav": true, "text": "Keep in mind there’s more space on the row for things like current price.", "commentUpdatedAt": "2026-12-13T12:30:02.275Z", "changed": true, "changes": ["Grocery v6: current price prominent right", "Reg price struck through on sale, ¢/oz + low beneath"], "then": "Favorite row, price buried in small text", "now": "Quest bars ★        $2.49  41¢/oz", "reviewed": false, "history": [], "updatedAt": "2026-12-13T12:30:02.275Z"}, {"id": "rev-2026-12-13-grocery-deals", "section": "grocery:deals", "label": "Deal cards", "date": "2026-12-13", "style": "Hum", "fav": false, "text": "I’d say the cards can be smaller and I can fit 2 rows of 6 items. Just the photo with a corner box of the current price color coordinated to the price green for low and red for high relative cost.", "commentUpdatedAt": "2026-12-13T12:31:04.884Z", "changed": true, "changes": ["Grocery v6: 6-across × 2-row photo grid", "Corner price green low → red high (¢/oz vs median)"], "then": "Big deal cards, 3 across", "now": "▦▦▦▦▦▦ photos · corner $ green/red", "reviewed": false, "history": [], "updatedAt": "2026-12-13T12:31:04.884Z"}, {"id": "rev-2026-12-13-grocery-chart", "section": "grocery:chart", "label": "¢/oz chart", "date": "2026-12-13", "style": "Hum", "fav": false, "text": "Plot is uglies than the habits 2.0. I’d take the habits 2.0 with the pop up bubble and highlighting feature of original habits app.", "commentUpdatedAt": "2026-12-13T12:31:42.870Z", "changed": true, "changes": ["Grocery v6: Habits-style scrub", "Popup bubble date/price + crosshair highlight"], "then": "Plain plot, no scrub bubble", "now": "Scrub → bubble $ · dashed crosshair ●", "reviewed": false, "history": [], "updatedAt": "2026-12-13T12:31:42.870Z"}, {"id": "rev-2026-12-13-steps-gauge", "section": "steps:gauge", "label": "Big number + gauge", "date": "2026-12-13", "style": "Hum", "fav": false, "text": "This can be much tighter. Steps repeated so redundant. Instead put trophy or sad face next to number.", "commentUpdatedAt": "2026-12-13T12:47:38.936Z", "changed": true, "changes": ["Steps v28: tighter gauge", "🏆/😢 next to number, redundant “steps” labels removed"], "then": "37,719 steps / steps repeated / gauge", "now": "🏆 37,719 · gauge · need/day", "reviewed": false, "history": [], "updatedAt": "2026-12-13T12:47:38.936Z"}, {"id": "rev-2026-12-13-printer-drawer", "section": "printer:drawer", "label": "Drawer designer", "date": "2026-12-13", "style": "Hum", "fav": false, "text": "I like the current view of the drawer designer best.", "commentUpdatedAt": "2026-12-13T12:48:08.180Z", "changed": false, "changes": ["No change — you liked current view"], "then": "Drawer designer", "now": "Same drawer designer", "reviewed": false, "history": [], "updatedAt": "2026-12-13T12:48:08.180Z"}, {"id": "rev-2026-12-13-jot-board", "section": "jot:board", "label": "Post-its · 3 across", "date": "2026-12-13", "style": "Hum", "fav": true, "text": "", "commentUpdatedAt": "2026-12-13T14:11:52.520Z", "changed": false, "changes": ["No change — ♥ kept"], "then": "Post-its 3 across", "now": "Same post-its ♥", "reviewed": false, "history": [], "updatedAt": "2026-12-13T14:11:52.520Z"}, {"id": "rev-2026-12-13-jot-categories", "section": "jot:categories", "label": "Categories", "date": "2026-12-13", "style": "Hum", "fav": true, "text": "Very nice, tight, collapsed and expanding. Love dragging the post it’s in.", "commentUpdatedAt": "2026-12-13T14:14:28.986Z", "changed": false, "changes": ["No change — ♥ kept, drag post-its in"], "then": "Categories ▾ collapsed", "now": "Same categories ♥ drag in", "reviewed": false, "history": [], "updatedAt": "2026-12-13T14:14:28.986Z"}, {"id": "rev-2026-12-13-habits-grid", "section": "habits:grid", "label": "Contribution grid", "date": "2026-12-13", "style": "Hum", "fav": false, "text": "This calendar sucks. No details give, no month labels or days.", "commentUpdatedAt": "2026-12-13T14:24:55.223Z", "changed": true, "changes": ["Style Lab v24: month + S–S day labels", "Tap cell date/value detail, Less→More legend"], "then": "Grid squares, no month/day labels", "now": "Oct Nov Dec · S M T W T F S · tap cell", "reviewed": false, "history": [], "updatedAt": "2026-12-13T14:24:55.223Z"}, {"id": "rev-2026-12-13-habits-plot", "section": "habits:plot", "label": "Habits 2.0 plot", "date": "2026-12-13", "style": "Hum", "fav": false, "text": "Y axis text isn’t great. I like the habit apps graphs better.", "commentUpdatedAt": "2026-12-13T14:25:48.923Z", "changed": true, "changes": ["Style Lab v24: clean Y ticks 0/10k/20k, 0–100%", "Tabular labels, gutter fits, toggles independent"], "then": "Y-axis text cramped / messy", "now": "0 · 10k · 20k · 30k clean axis", "reviewed": false, "history": [], "updatedAt": "2026-12-13T14:25:48.923Z"}];
  var revIndex = 0, revShowReviewed = false; /* v26: init before first render() (was line ~1864, after render at ~1110 -> queue[undefined] threw, empty slider) */
  var state = load();
  var _revBefore = JSON.stringify(state.comments || {});
  state.revisions = cleanRevisions(state.revisions);
  migrateRevisionComments(state.comments, state.revisions);
  if (seededThemes || droppedSplit || JSON.stringify(state.comments || {}) !== _revBefore) persist();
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

  /* v22: Habits 2.0-type plots in the Habits mock — bento mini cards +
     main plot (MA5/15/30 + Daily toggles, 1W/30D/90D/YTD/1Y, Raw⇄% of
     high, legend isolate, hold-drag scrub), tap card/⛶ to expand.
     Expanded view has NO ⛶ (already expanded): ✕ / backdrop / Esc only.
     Styled purely by the skin vars, so every style control restyles it. */
  var MOCK_HABITS = [
    { id: "steps", name: "Steps", base: 26000, trend: 32, amp: 5200, seed: 23, bars: false, fmt: function (v) { return (v / 1000).toFixed(1) + "k"; } },
    { id: "pushups", name: "Push-ups", base: 12, trend: 0.035, amp: 6, seed: 29, bars: true, fmt: function (v) { return String(Math.round(v)); } },
    { id: "squats", name: "Squats", base: 6, trend: 0.02, amp: 4, seed: 31, bars: true, fmt: function (v) { return String(Math.round(v)); } },
    { id: "sleep", name: "Sleep", base: 6.4, trend: 0.001, amp: 0.7, seed: 37, bars: false, fmt: function (v) { var h = Math.floor(v); return h + "h" + String(Math.round((v - h) * 60)).padStart(2, "0"); } },
    { id: "weight", name: "Weight", base: 188, trend: -0.018, amp: 1.6, seed: 41, bars: false, fmt: function (v) { return String(Math.round(v)); } },
    { id: "coffee", name: "Coffee", base: 1.4, trend: 0.001, amp: 0.9, seed: 43, bars: true, fmt: function (v) { return String(Math.max(0, Math.round(v))); } }
  ];
  var MOCK_RANGES = [["7", "1W"], ["30", "30D"], ["90", "90D"], ["ytd", "YTD"], ["365", "1Y"]];
  var mockPlot = { habit: "pushups", range: "90", ma5: true, ma15: true, ma30: true,
    daily: true, pct: false, isolate: "", expanded: "" };
  function mockSeries(h) {
    if (h._vals) return h._vals;
    var vals = [];
    for (var i = 0; i < 365; i++) {
      var w = Math.sin(i / 9.3 + h.seed) * 0.55 + Math.sin(i / 3.7 + h.seed * 2) * 0.3 +
        Math.sin(i * 12.9898 + h.seed * 78.233) * 0.35;
      vals.push(Math.max(0, h.base + h.trend * i + w * h.amp));
    }
    h._vals = vals; return vals;
  }
  function mockHabit(id) {
    for (var i = 0; i < MOCK_HABITS.length; i++) if (MOCK_HABITS[i].id === id) return MOCK_HABITS[i];
    return MOCK_HABITS[1];
  }
  function mockWindow(range) {
    var days = range === "ytd" ? 346 : parseInt(range, 10) || 90;
    var end = new Date(2026, 11, 12), out = [];
    for (var i = days - 1; i >= 0; i--) {
      var d = new Date(end); d.setDate(d.getDate() - i); out.push(d);
    }
    return out;
  }
  function mockBuckets(h, range) {
    var dates = mockWindow(range), all = mockSeries(h);
    var vals = all.slice(365 - dates.length);
    if (vals.length <= 62) return { dates: dates, vals: vals };
    var step = Math.ceil(vals.length / 52), bd = [], bv = [];
    for (var i = 0; i < vals.length; i += step) {
      var chunk = vals.slice(i, i + step);
      bv.push(chunk.reduce(function (a, b) { return a + b; }, 0) / chunk.length);
      bd.push(dates[Math.min(i + step - 1, dates.length - 1)]);
    }
    return { dates: bd, vals: bv };
  }
  function mockMA(vals, win) {
    return vals.map(function (_, i) {
      var from = Math.max(0, i - win + 1), sum = 0;
      for (var j = from; j <= i; j++) sum += vals[j];
      return sum / (i - from + 1);
    });
  }
  function mockEsc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
  // Round axis ticks like the Habits apps: step 1/2/2.5/5 x 10^n.
  function mockNiceTicks(max) {
    if (!(max > 0)) return [0, 1];
    var raw = max / 4, mag = Math.pow(10, Math.floor(Math.log10(raw))), step = 10 * mag;
    // Closest nice step to max/4 (not just the next one up, which left
    // Steps with 0/20k/40k/60k and a third of the plot empty).
    [1, 2, 2.5, 5, 10].forEach(function (m) {
      if (Math.abs(Math.log(m * mag / raw)) < Math.abs(Math.log(step / raw))) step = m * mag;
    });
    var ticks = [], top = Math.ceil(max / step) * step;
    for (var v = 0; v <= top + step / 1000; v += step) ticks.push(Math.round(v * 1000) / 1000);
    return ticks;
  }
  function mockAxisFmt(v, h) {
    if (mockPlot.pct) return Math.round(v) + "%";
    if (Math.abs(v) >= 1000) { var kv = v / 1000; return (Math.round(kv * 10) / 10).toString().replace(/\.0$/, "") + "k"; }
    if (h.id === "sleep") return v % 1 === 0 ? v + "h" : h.fmt(v);
    return String(Math.round(v * 10) / 10).replace(/\.0$/, "");
  }
  function mockPlotHtml(habitId, expanded) {
    var h = mockHabit(habitId), b = mockBuckets(h, mockPlot.range);
    var vals = b.vals, high = Math.max.apply(null, vals) || 1;
    var scale = mockPlot.pct ? function (v) { return v / high * 100; } : function (v) { return v; };
    var tw = (typeof state !== "undefined" && state.current) || {}, W = 320, H = Math.round((expanded ? 170 : 118) * (tw.chartHeight || 100) / 100), padR = 6, padT = 7, padB = tw.axisLabels === "off" ? 6 : 15;
    var shown = vals.map(scale); if (tw.smoothing) { var sm = mockMA(shown, 5), k = tw.smoothing / 100; shown = shown.map(function (v, i) { return v * (1 - k) + sm[i] * k; }); }
    // v24 (habits:plot comment): Habits 2.0-style Y axis — round "nice"
    // ticks (1/2/2.5/5 x 10^n, ~4 of them), k-format, tight gutter sized
    // to the longest label so text never clips or crowds the plot.
    var yTicks = mockNiceTicks(mockPlot.pct ? 100 : high * 1.05), top = yTicks[yTicks.length - 1] || 1;
    var yLabels = yTicks.map(function (v) { return mockAxisFmt(v, h); });
    var padL = tw.axisLabels === "off" ? 6 :
      Math.max(16, Math.min(34, Math.max.apply(null, yLabels.map(function (s) { return s.length; })) * 5.2 + 7));
    var pw = W - padL - padR, ph = H - padT - padB, n = shown.length;
    function X(i) { return padL + (n <= 1 ? pw / 2 : i / (n - 1) * pw); }
    function Y(v) { return padT + (1 - v / top) * ph; }
    function pts(arr) { return arr.map(function (v, i) { return X(i).toFixed(1) + "," + Y(v).toFixed(1); }).join(" "); }
    var lines = [
      { key: "daily", label: "Daily", on: mockPlot.daily, cls: "plot-daily g-line", vals: shown },
      { key: "ma5", label: "MA5", on: mockPlot.ma5, cls: "plot-ma5", vals: mockMA(shown, 5) },
      { key: "ma15", label: "MA15", on: mockPlot.ma15, cls: "plot-ma15", vals: mockMA(shown, 15) },
      { key: "ma30", label: "MA30", on: mockPlot.ma30, cls: "plot-ma30", vals: mockMA(shown, 30) }
    ];
    var vis = lines.filter(function (l) { return l.on && (!mockPlot.isolate || mockPlot.isolate === l.key); });
    // Gridlines and axis labels are independent toggles: labels stay
    // when gridlines are off, and vanish (with the gutter) when axis
    // labels are off instead of clipping at the left edge.
    var grid = "";
    yTicks.forEach(function (v, ti) {
      var y = Y(v);
      if (tw.gridlines !== "off") grid += '<line class="' + (v === 0 ? "plot-baseline" : "plot-gridline") +
        '" x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y.toFixed(1) + '"/>';
      if (tw.axisLabels !== "off") grid += '<text class="plot-ytick" x="' + (padL - 4) + '" y="' +
        (y + 3).toFixed(1) + '" text-anchor="end">' + yLabels[ti] + "</text>";
    });
    var months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    var xlab = (tw.axisLabels === "off" ? [] : [0, 0.33, 0.66, 1]).map(function (f, fi) {
      var i = Math.round(f * (n - 1)), d = b.dates[i];
      // Edge labels anchor inward so they never clip or collide.
      var anchor = fi === 0 ? "start" : fi === 3 ? "end" : "middle";
      return '<text class="plot-xtick" x="' + X(i).toFixed(1) + '" y="' + (H - 4) + '" text-anchor="' + anchor + '">' +
        months[d.getMonth()] + " " + d.getDate() + "</text>";
    }).join("");
    var bw = Math.max(1, pw / n * (1 - (tw.barGap || 0) / 100));
    var bars = '<g class="g-bars plot-bars">' + shown.map(function (v, i) {
      return '<rect x="' + (X(i) - bw / 2).toFixed(1) + '" y="' + Y(v).toFixed(1) + '" width="' + bw.toFixed(1) +
        '" height="' + Math.max(0, Y(0) - Y(v)).toFixed(1) + '"/>';
    }).join("") + "</g>";
    var area = '<path class="g-area plot-area" d="M' + X(0).toFixed(1) + "," + Y(0).toFixed(1) + " " +
      shown.map(function (v, i) { return "L" + X(i).toFixed(1) + "," + Y(v).toFixed(1); }).join(" ") +
      " L" + X(n - 1).toFixed(1) + "," + Y(0).toFixed(1) + ' Z"/>';
    var dots = '<g class="g-dots plot-dots">' + shown.map(function (v, i) {
      return '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(v).toFixed(1) + '" r="' + (tw.dotSize || 0) + '"/>';
    }).join("") + "</g>";
    var svg = '<svg class="ap-plot" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" role="img" aria-label="' +
      mockEsc(h.name) + ' plot"><g class="plot-grid">' + grid + '</g><g class="plot-axis">' + xlab + "</g>" +
      (mockPlot.daily && (!mockPlot.isolate || mockPlot.isolate === "daily") ? bars + area + dots : "") +
      vis.map(function (l) { return '<polyline class="' + l.cls + '" stroke-width="' + (tw.lineWidth || 2) + '" points="' + pts(l.vals) + '"/>'; }).join("") + "</svg>";
    function chip(act, val, label, on) {
      return '<button type="button" class="plot-chip' + (on ? " is-on" : "") + '" data-plot-act="' + act +
        '" data-plot-val="' + val + '" aria-pressed="' + !!on + '">' + label + "</button>";
    }
    var rangeRow = '<div class="plot-tools plot-ranges">' + MOCK_RANGES.map(function (r) {
      return chip("range", r[0], r[1], mockPlot.range === r[0]);
    }).join("") + "</div>";
    var tools = '<div class="plot-tools">' +
      chip("toggle", "ma5", "MA5", mockPlot.ma5) + chip("toggle", "ma15", "MA15", mockPlot.ma15) +
      chip("toggle", "ma30", "MA30", mockPlot.ma30) + chip("toggle", "daily", "Daily", mockPlot.daily) +
      chip("toggle", "pct", mockPlot.pct ? "% high" : "Raw", mockPlot.pct) +
      (expanded ? "" : '<button type="button" class="plot-chip" data-plot-act="expand" data-plot-val="' + h.id +
        '" aria-label="Expand ' + mockEsc(h.name) + ' plot">⛶</button>') +
      '<span class="plot-hint">hold + drag</span></div>';
    var legend = '<div class="ap-legend plot-legend">' + lines.map(function (l) {
      var dim = mockPlot.isolate && mockPlot.isolate !== l.key;
      return '<button type="button" class="legend-btn' + (dim ? " is-dim" : "") + '" data-plot-act="isolate" data-plot-val="' +
        l.key + '" title="Tap to isolate">' + l.label + "</button>";
    }).join("") + "</div>";
    var scrub = JSON.stringify({ labels: b.dates.map(function (d) { return months[d.getMonth()] + " " + d.getDate(); }),
      vals: vals.map(function (v) { return Math.round(v * 10) / 10; }),
      ma5: mockMA(vals, 5).map(function (v) { return Math.round(v * 10) / 10; }) }).replace(/"/g, "&quot;");
    var legendHtml = tw.legendPos === "off" ? "" : legend;
    return rangeRow + tools + (tw.legendPos === "top" ? legendHtml : "") +
      '<div class="plot-wrap" data-scrub="' + scrub + '" data-fmt="' + h.id + '">' + svg +
      '<div class="plot-cross" hidden></div><div class="plot-read" hidden></div></div>' + (tw.legendPos === "top" ? "" : legendHtml);
  }
  function mockBentoHtml() {
    var cards = MOCK_HABITS.map(function (h) {
      var vals = mockSeries(h).slice(-30);
      var latest = vals[vals.length - 1];
      var avg = vals.reduce(function (a, b) { return a + b; }, 0) / vals.length;
      var hi = Math.max.apply(null, vals), lo = Math.min.apply(null, vals), span = (hi - lo) || 1;
      var spark;
      if (h.bars) {
        spark = "<svg viewBox=\"0 0 60 18\" preserveAspectRatio=\"none\"><g>" + vals.slice(-7).map(function (v, i) {
          var bh = 3 + (v - lo) / span * 14;
          return '<rect x="' + (2 + i * 8.4).toFixed(1) + '" y="' + (18 - bh).toFixed(1) + '" width="6" height="' + bh.toFixed(1) + '"/>';
        }).join("") + "</g></svg>";
      } else {
        spark = '<svg viewBox="0 0 60 18" preserveAspectRatio="none"><polyline points="' + vals.map(function (v, i) {
          return (1 + i / (vals.length - 1) * 58).toFixed(1) + "," + (16 - (v - lo) / span * 14).toFixed(1);
        }).join(" ") + '"/></svg>';
      }
      return '<button type="button" class="bento-card" data-plot-act="expand" data-plot-val="' + h.id +
        '" aria-label="Expand ' + mockEsc(h.name) + '"><span class="bento-head">' + mockEsc(h.name) +
        '<i class="expand-ic">⛶</i></span><b>' + h.fmt(latest) + "</b>" + spark +
        '<small class="bento-foot">avg ' + h.fmt(avg) + " · 30d</small></button>";
    }).join("");
    cards += '<div class="bento-card"><span>Logged</span><b>90%</b><div class="bento-bar"><i style="width:90%"></i></div><small class="bento-foot">12/34 today</small></div>' +
      '<div class="bento-card"><span>Streak</span><b>102d</b><div class="bento-dots"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div><small class="bento-foot">best run</small></div>' +
      '<div class="bento-card"><span>Week</span><b>5/7</b><div class="bento-dots"><i></i><i></i><i class="off"></i><i></i><i></i><i class="off"></i><i></i></div><small class="bento-foot">days logged</small></div>';
    return cards;
  }

  function variantHtml(kind, expanded) {
    var tw = (typeof state !== "undefined" && state.current) || {}, W = 320, H = Math.round((expanded ? 190 : 120) * (tw.chartHeight || 100) / 100);
    var expandBtn = expanded ? "" : '<button type="button" class="plot-chip" data-plot-act="expand" data-plot-val="var:' + kind + '" aria-label="Expand ' + kind + ' plot">⛶</button>';
    if (kind === "stacked") {
      var a = mockSeries(mockHabit("squats")).slice(-14), b = mockSeries(mockHabit("pushups")).slice(-14);
      var ha = Math.max.apply(null, a), hb = Math.max.apply(null, b), bw = (W - 36) / 14 * (1 - (tw.barGap || 0) / 100);
      var bars = a.map(function (v, i) {
        var x = 30 + i * (W - 36) / 14, h1 = v / ha * 50, h2 = b[i] / hb * 50, base = H - 18;
        return '<rect class="stack-a" x="' + x.toFixed(1) + '" y="' + (base - h1).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h1.toFixed(1) + '"/>' +
          '<rect class="stack-b" x="' + x.toFixed(1) + '" y="' + (base - h1 - h2).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h2.toFixed(1) + '"/>';
      }).join("");
      var grid = tw.gridlines === "off" ? "" : [0, 50, 100, 150, 200].map(function (v) {
        var y = H - 18 - v / 200 * 100 * (H - 30) / 102;
        return '<line x1="30" y1="' + y.toFixed(1) + '" x2="' + (W - 6) + '" y2="' + y.toFixed(1) + '"/>' +
          (tw.axisLabels === "off" ? "" : '<text x="27" y="' + (y + 3).toFixed(1) + '" text-anchor="end">' + v + '%</text>');
      }).join("");
      return '<div class="plot-tools"><span class="plot-hint">% of own high · axis 200%</span>' + expandBtn + '</div>' +
        '<svg class="ap-plot" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none"><g class="plot-grid">' + grid + '</g>' + bars + '</svg>' +
        (tw.legendPos === "off" ? "" : '<div class="ap-legend"><b>■ Squats</b><span>■ Push-ups</span></div>');
    }
    if (kind === "grid") {
      // v24 (habits:grid comment): a real calendar — week columns x
      // Sun..Sat rows, month labels on top, day labels on the left,
      // every cell carries its date + value (title/aria + tap detail).
      var gh = mockHabit("pushups"), gvals = mockSeries(gh).slice(-84),
        gdates = mockWindow(84), ghi = Math.max.apply(null, gvals) || 1,
        gmonths = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"],
        gdows = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"], weeks = 12;
      function gdetail(i) {
        var d = gdates[i];
        return gdows[d.getDay()] + ", " + gmonths[d.getMonth()] + " " + d.getDate() +
          " · " + gh.fmt(gvals[i]) + " push-ups";
      }
      var glabels = Array.from({ length: weeks }, function (_, w) {
        // Label the column where a new month first appears.
        for (var r = 0; r < 7; r++) {
          var d = gdates[w * 7 + r];
          if (d.getDate() === 1 || (w === 0 && r === 0)) return gmonths[d.getMonth()];
        }
        return "";
      });
      glabels.forEach(function (label, w) { // no two labels crowding/overlapping
        if (label && (glabels[w + 1] || glabels[w + 2])) glabels[w] = "";
      });
      var ghead = '<span class="contrib-corner"></span>' + glabels.map(function (label) {
        return '<span class="contrib-month">' + label + "</span>";
      }).join("");
      var grows = "";
      for (var row = 0; row < 7; row++) {
        grows += '<span class="contrib-dow" aria-hidden="true">' + "SMTWTFS"[row] + "</span>";
        for (var wk = 0; wk < weeks; wk++) {
          var idx = wk * 7 + row, det = gdetail(idx);
          grows += '<button type="button" class="contrib-cell' + (idx === 83 ? " is-today" : "") +
            '" style="opacity:' + (0.12 + 0.88 * gvals[idx] / ghi).toFixed(2) +
            '" title="' + det + '" aria-label="' + det + '" data-grid-detail="' + det + '"></button>';
        }
      }
      var glegend = '<div class="ap-legend contrib-legend"><span>Less</span>' +
        [0.12, 0.34, 0.56, 0.78, 1].map(function (o) {
          return '<i class="contrib-swatch" style="opacity:' + o + '"></i>';
        }).join("") + "<span>More</span></div>";
      return '<div class="plot-tools"><span class="plot-hint">12 weeks · tap a day</span>' + expandBtn + '</div>' +
        (tw.legendPos === "top" ? glegend : "") +
        '<div class="contrib-wrap"><div class="contrib-grid" role="group" aria-label="Push-ups, last 12 weeks" ' +
        'style="--plot-radius:' + (tw.plotRadius || 0) + 'px">' + ghead + grows + "</div>" +
        '<div class="contrib-detail" aria-live="polite">' + gdetail(83) + " (today)</div></div>" +
        (tw.legendPos === "off" || tw.legendPos === "top" ? "" : glegend);
    }
    if (kind === "donut") {
      var parts = [["Fitness", 34], ["Health", 28], ["Food", 18], ["Daily", 20]], off = 25, circ = 2 * Math.PI * 42;
      var segs = parts.map(function (p, i) {
        var len = p[1] / 100 * circ, s = '<circle class="donut-seg d' + i + '" cx="60" cy="60" r="42" stroke-dasharray="' + len.toFixed(1) + ' ' + (circ - len).toFixed(1) + '" stroke-dashoffset="' + (off / 100 * circ).toFixed(1) + '"/>';
        off -= p[1]; return s;
      }).join("");
      return '<div class="plot-tools"><span class="plot-hint">share of logged</span>' + expandBtn + '</div>' +
        '<div class="donut-wrap"><svg class="donut" viewBox="0 0 120 120">' + segs + '<text x="60" y="64" text-anchor="middle">90%</text></svg>' +
        (tw.legendPos === "off" ? "" : '<div class="ap-legend donut-legend">' + parts.map(function (p) { return '<span>' + p[0] + ' ' + p[1] + '%</span>'; }).join("") + '</div>') + '</div>';
    }
    // grocery / steps regenerated line+bars
    var series = kind === "grocery" ? [22.4, 19.8, 21.1, 16.2, 17.5, 14.6, 15.9, 13.8, 14.9, 12.7]
      : [29.1, 31.4, 30.2, 34.8, 36.9, 35.6, 37.7, 36.4, 38.2, 37.9];
    var top2 = Math.max.apply(null, series) * 1.1, padL = tw.axisLabels === "off" ? 6 : 30;
    function X2(i) { return padL + i / (series.length - 1) * (W - padL - 6); }
    function Y2(v) { return 8 + (1 - v / top2) * (H - 26); }
    var bw2 = Math.max(2, (W - padL) / series.length * (1 - (tw.barGap || 0) / 100));
    var grid2 = tw.gridlines === "off" ? "" : [0, 0.5, 1].map(function (f) {
      var y = Y2(top2 * f);
      return '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - 6) + '" y2="' + y.toFixed(1) + '"/>' +
        (tw.axisLabels === "off" ? "" : '<text x="' + (padL - 3) + '" y="' + (y + 3).toFixed(1) + '" text-anchor="end">' + (kind === "grocery" ? (top2 * f).toFixed(0) + '¢' : (top2 * f).toFixed(0) + 'k') + '</text>');
    }).join("");
    return '<svg class="ap-plot" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none"><g class="plot-grid">' + grid2 + '</g>' +
      '<g class="g-bars plot-bars">' + series.map(function (v, i) {
        return '<rect x="' + (X2(i) - bw2 / 2).toFixed(1) + '" y="' + Y2(v).toFixed(1) + '" width="' + bw2.toFixed(1) + '" height="' + (Y2(0) - Y2(v)).toFixed(1) + '"/>';
      }).join("") + '</g><path class="g-area plot-area" d="M' + X2(0).toFixed(1) + ',' + Y2(0).toFixed(1) + ' ' +
      series.map(function (v, i) { return 'L' + X2(i).toFixed(1) + ',' + Y2(v).toFixed(1); }).join(' ') + ' L' + X2(series.length - 1).toFixed(1) + ',' + Y2(0).toFixed(1) + ' Z"/>' +
      '<polyline class="g-line" stroke-width="' + (tw.lineWidth || 2) + '" points="' + series.map(function (v, i) { return X2(i).toFixed(1) + ',' + Y2(v).toFixed(1); }).join(' ') + '"/>' +
      '<g class="g-dots plot-dots">' + series.map(function (v, i) { return '<circle cx="' + X2(i).toFixed(1) + '" cy="' + Y2(v).toFixed(1) + '" r="' + (tw.dotSize || 0) + '"/>'; }).join("") + '</g></svg>' +
      (tw.legendPos === "off" ? "" : '<div class="ap-legend"><b>' + (kind === "grocery" ? '— Today ¢/oz · low 12.7¢' : '— Daily goal · need 37,553/day') + '</b></div>');
  }
  function mockExpandedHtml(habitId) {
    if (String(habitId).indexOf("var:") === 0) {
      var kind = habitId.slice(4);
      return '<div class="mock-expand-panel" role="dialog" aria-modal="true" aria-label="' + kind + ' plot">' +
        '<div class="mock-expand-head"><strong>' + kind + '</strong>' +
        '<button type="button" class="plot-chip mock-expand-close" data-plot-act="close" aria-label="Close">✕</button></div>' +
        variantHtml(kind, true) + "</div>";
    }
    var h = mockHabit(habitId);
    return '<div class="mock-expand-panel" role="dialog" aria-modal="true" aria-label="' + mockEsc(h.name) + ' plot">' +
      '<div class="mock-expand-head"><strong>' + mockEsc(h.name) + "</strong>" +
      '<button type="button" class="plot-chip mock-expand-close" data-plot-act="close" aria-label="Close">✕</button></div>' +
      mockPlotHtml(habitId, true) + "</div>";
  }
  function paintMockPlots() {
    var plotEl = document.getElementById("mockPlot");
    if (plotEl) plotEl.innerHTML = mockPlotHtml(mockPlot.habit, false);
    [["mockStacked","stacked"],["mockGrid","grid"],["mockDonut","donut"],["mockGroceryChart","grocery"],["mockStepsChart","steps"]].forEach(function (pair) {
      var el = document.getElementById(pair[0]); if (el) el.innerHTML = variantHtml(pair[1], false);
    });
    var bentoEl = document.getElementById("mockBento");
    if (bentoEl) bentoEl.innerHTML = mockBentoHtml();
    var host = document.getElementById("mockExpand");
    if (host) {
      var skin = document.getElementById("appPreviewSkin");
      if (skin && host.style) { // overlay lives on body: inherit current style vars
        ["--bg","--surface","--ink","--muted","--border","--accent","--accent-soft","--on-accent",
         "--accent-text","--radius","--chart","--chip-radius","--chip-h","--edge-pad","--row-gap",
         "--mock-font","--heading-scale","--number-scale"].forEach(function (n) {
          var v = skin.style.getPropertyValue ? skin.style.getPropertyValue(n) : "";
          if (v) host.style.setProperty(n, v);
        });
        host.dataset.graph = skin.dataset.graph || "line";
        host.style.fontFamily = skin.style.fontFamily || "";
      }
      host.hidden = !mockPlot.expanded;
      host.innerHTML = mockPlot.expanded ? mockExpandedHtml(mockPlot.expanded) : "";
    }
  }
  function mockScrub(wrap, clientX) {
    var data;
    try { data = JSON.parse(wrap.getAttribute("data-scrub")); } catch (e) { return; }
    var rect = wrap.getBoundingClientRect();
    if (!rect.width || !data.labels.length) return;
    var frac = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    var idx = Math.round(frac * (data.labels.length - 1));
    var h = mockHabit(wrap.getAttribute("data-fmt"));
    var cross = wrap.querySelector(".plot-cross"), read = wrap.querySelector(".plot-read");
    if (cross) { cross.hidden = false; cross.style.left = (frac * 100) + "%"; }
    if (read) {
      read.innerHTML = "<strong>" + data.labels[idx] + "</strong> " + h.fmt(data.vals[idx]) +
        " <span>MA5 " + h.fmt(data.ma5[idx]) + "</span>";
      read.hidden = false;
      read.style.left = Math.max(2, Math.min(56, frac * 100)) + "%";
    }
  }
  function initMockPlots() {
    var skin = document.getElementById("appPreviewSkin");
    if (!skin || skin.dataset.mockPlots) { paintMockPlots(); return; }
    skin.dataset.mockPlots = "1";
    var host = document.createElement("div");
    host.id = "mockExpand"; host.className = "mock-expand app-skin"; host.hidden = true;
    document.body.appendChild(host);
    function showGridDetail(e) {
      var c = e.target;
      while (c && c !== document.body && !(c.getAttribute && c.getAttribute("data-grid-detail"))) c = c.parentNode;
      if (!c || c === document.body) return;
      var wrap = c;
      while (wrap && wrap !== document.body && !(wrap.classList && wrap.classList.contains("contrib-wrap"))) wrap = wrap.parentNode;
      var line = wrap && wrap.querySelector ? wrap.querySelector(".contrib-detail") : null;
      if (line) line.textContent = c.getAttribute("data-grid-detail");
      if (wrap && wrap.querySelectorAll) wrap.querySelectorAll(".contrib-cell.is-sel").forEach(function (x) { x.classList.remove("is-sel"); });
      if (c.classList) c.classList.add("is-sel");
    }
    document.body.addEventListener("click", showGridDetail);
    document.body.addEventListener("mouseover", showGridDetail);
    document.body.addEventListener("focusin", showGridDetail);
    document.body.addEventListener("click", function (e) {
      var t = e.target;
      while (t && t !== document.body && !(t.getAttribute && t.getAttribute("data-plot-act"))) t = t.parentNode;
      if (!t || t === document.body) {
        if (e.target === host) { mockPlot.expanded = ""; paintMockPlots(); }
        return;
      }
      var act = t.getAttribute("data-plot-act"), val = t.getAttribute("data-plot-val");
      if (act === "range") mockPlot.range = val;
      else if (act === "toggle") mockPlot[val] = !mockPlot[val];
      else if (act === "isolate") mockPlot.isolate = mockPlot.isolate === val ? "" : val;
      else if (act === "expand") { mockPlot.expanded = val; mockPlot.habit = val; }
      else if (act === "close") mockPlot.expanded = "";
      else return;
      paintMockPlots();
    });
    var scrubbing = false;
    document.body.addEventListener("pointerdown", function (e) {
      var wrap = e.target;
      while (wrap && wrap !== document.body && !(wrap.classList && wrap.classList.contains("plot-wrap"))) wrap = wrap.parentNode;
      if (!wrap || wrap === document.body) return;
      scrubbing = true; mockScrub(wrap, e.clientX);
    });
    document.body.addEventListener("pointermove", function (e) {
      if (!scrubbing) return;
      var wrap = document.querySelector(".mock-expand .plot-wrap") || document.querySelector(".plot-wrap");
      if (wrap) mockScrub(wrap, e.clientX);
    });
    ["pointerup", "pointercancel"].forEach(function (ev) {
      document.body.addEventListener(ev, function () { scrubbing = false; });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && mockPlot.expanded) { mockPlot.expanded = ""; paintMockPlots(); }
    });
    paintMockPlots();
  }
  if (typeof window !== "undefined") {
    window.__styleRevisions = { seed: REVISION_SEED, clean: cleanRevisions, migrate: migrateRevisionComments, queue: revisionQueue, update: updateRevisionComment, state: state };
    window.__stylePlots = { plotHtml: mockPlotHtml, bentoHtml: mockBentoHtml, variantHtml: variantHtml,
      expandedHtml: mockExpandedHtml, state: mockPlot, habits: MOCK_HABITS, appState: state };
    window.__styleSpec = { markdown: styleSpecMarkdown, export: exportStyleSpec, comments: commentExportRows };
  }

  function buildChartControls() {
    var host = document.getElementById("chartControls"); if (!host || host.dataset.built) return;
    host.dataset.built = "1";
    [["gridlines","Gridlines",[["on","On"],["off","Off"]]],
     ["axisLabels","Axis labels",[["on","On"],["off","Off"]]],
     ["legendPos","Legend",[["top","Top"],["bottom","Bottom"],["off","Off"]]]].forEach(function (row) {
      var wrap = document.createElement("div"); wrap.className = "ctl-row";
      var lab = document.createElement("span"); lab.textContent = row[1]; wrap.appendChild(lab);
      row[2].forEach(function (opt) {
        var b = document.createElement("button"); b.type = "button"; b.className = "ctl-chip";
        b.dataset.ctl = row[0]; b.dataset.value = opt[0]; b.textContent = opt[1];
        b.addEventListener("click", function () {
          state.current[row[0]] = opt[0]; state.updatedAt = new Date().toISOString(); persist(); render();
        });
        wrap.appendChild(b);
      });
      host.appendChild(wrap);
    });
  }
  [buildStarters, buildEdit, buildSliders, buildChartControls, initMockPlots].forEach(function (build) {
    try { build(); } catch (e) { /* one Changes section must not hide the rest */ }
  });
  document.getElementById("starterPrev").addEventListener("click", function () { starterPage = (starterPage + starterPageCount() - 1) % starterPageCount(); buildStarters(); });
  document.getElementById("starterNext").addEventListener("click", function () { starterPage = (starterPage + 1) % starterPageCount(); buildStarters(); });
  var sampleRange = document.getElementById("sampleRange");
  if (sampleRange) sampleRange.addEventListener("input", function (event) {
    document.getElementById("sliderValue").textContent = event.target.value;
  });
  document.getElementById("copyBtn").addEventListener("click", copyStyle);
  var exportSpecBtn = document.getElementById("exportSpecBtn");
  if (exportSpecBtn) exportSpecBtn.addEventListener("click", exportStyleSpec);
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
  if (window.StylePreviewLayouts && document.getElementById("previewLayoutPicker")) {
    StylePreviewLayouts.mount({
      getLayout: function () { return state.previewLayout || "current"; },
      setLayout: function (id) {
        state.previewLayout = window.StylePreviewLayouts.ids[id] ? id : "current";
        state.updatedAt = new Date().toISOString();
        persist();
      },
      rerender: function () { render(); }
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
      "chart-height " + current.chartHeight + "% · line " + current.lineWidth + " · dots " + current.dotSize + " · bar-gap " + current.barGap + "% · smoothing " + current.smoothing + "% · plot-corners " + current.plotRadius + "px\n" +
      "gridlines " + current.gridlines + " · axis " + current.axisLabels + " · legend " + current.legendPos + "\n" +
      ((state.layoutFavs && state.layoutFavs.length) ? "layout-favorites " + state.layoutFavs.join(", ") + "\n" : "") +
      ((state.layoutViewFavs && state.layoutViewFavs.length) ? "liked-layouts " + state.layoutViewFavs.join(", ") + "\n" : "") +
      "preview-layout " + (state.previewLayout || "current") + "\n" +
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

  function starterLabel(current) {
    var id = (current && current.starter) || "custom";
    var found = starterList().filter(function (s) { return s.id === id; })[0];
    if (found) return found.label;
    return id === "custom" ? "Custom" : id;
  }
  function savedStyleName() {
    var look = (state.looks || []).filter(function (item) { return item.id === activeThemeId; })[0];
    return look && look.name ? look.name : "";
  }
  function activeStyleName() {
    var saved = savedStyleName();
    if (saved) return saved;
    if (state.current.starter && state.current.starter !== "custom") return starterLabel(state.current);
    return styleLabel();
  }
  function specBorder(current) {
    if (!(current.colors && current.colors.paper)) return paperOf(current).borderHex || paperOf(current).border;
    var named = PAPERS[current.paper];
    if (named && named.border) return named.borderHex || named.border;
    return paperOf(current).borderHex || paperOf(current).border;
  }
  function mdCell(value) {
    return String(value == null ? "" : value).replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();
  }
  function commentExportRows() {
    var seen = {}, rows = [];
    (state.revisions || []).forEach(function (r) {
      if (!r || !r.section) return;
      seen[r.section] = 1;
      var c = (state.comments || {})[r.section];
      var fav, text, status;
      if (c && (c.fav || c.text) && String(c.updatedAt || "") > String(r.commentUpdatedAt || "")) {
        status = r.history && r.history.length ? "updated" : "current";
        fav = !!c.fav || !!r.fav; text = c.text || r.text;
      } else if (r.changed) {
        status = "changed — awaiting update";
        fav = !!r.fav; text = r.text;
      } else {
        status = "current"; fav = !!r.fav || !!(c && c.fav); text = (c && c.text) || r.text;
      }
      if (fav || text) rows.push({ key: r.section, label: r.label || r.section, fav: fav, text: text || "", status: status, style: (c && c.style) || r.style || "" });
    });
    Object.keys(state.comments || {}).sort().forEach(function (k) {
      var c = state.comments[k];
      if (!seen[k] && c && (c.fav || c.text)) rows.push({ key: k, label: k, fav: !!c.fav, text: c.text || "", status: "current", style: c.style || "" });
    });
    return rows;
  }
  function styleSpecMarkdown() {
    var current = state.current;
    var paper = paperOf(current);
    var accent = accentOf(current);
    var name = activeStyleName();
    var starter = starterLabel(current);
    var chart = (current.colors && current.colors.chart) || accent.hexDisplay || accent.hex;
    var fontStack = FONTS[current.type] || FONTS.system;
    var rows = commentExportRows();
    var hearts = rows.filter(function (row) { return row.fav; });
    var lines = [
      "# Style Lab spec",
      "",
      "Repo-ready export for `mathoose/cursor-apps`. Agents read this file before creating or editing any web app, and enforce the locked principles and tokens below.",
      "",
      "## Active style",
      "",
      "- Name: " + mdCell(name),
      "- Starter base: " + mdCell(starter) + " (`" + mdCell(current.starter || "custom") + "`)",
      "",
      "## Locked principles",
      "",
      "Always enforced:",
      "",
      "- Minimal empty space",
      "- Tight rows",
      "- Max info in one place",
      "- No round bubbles",
      "- Top/bottom bars never cover content (back, Export, and version always accessible)",
      "",
      "## Theme tokens",
      "",
      "### Colors",
      "",
      "| Token | Value |",
      "| --- | --- |",
      "| paper | `" + mdCell(paper.bgHex || paper.bg) + "` |",
      "| surface | `" + mdCell(paper.surfaceHex || paper.surface) + "` |",
      "| ink | `" + mdCell(paper.inkHex || paper.ink) + "` |",
      "| muted | `" + mdCell(paper.mutedHex || paper.muted) + "` |",
      "| border | `" + mdCell(specBorder(current)) + "` |",
      "| accent | `" + mdCell(accent.hexDisplay || accent.hex) + "` |",
      "| on-accent | `" + mdCell(accent.on) + "` |",
      "| chart | `" + mdCell(chart) + "` |",
      "",
      "### Radii",
      "",
      "| Token | Value |",
      "| --- | --- |",
      "| corners | `" + mdCell(radiusOf(current)) + "` |",
      "| chips | `" + mdCell(current.chipShape) + " · " + mdCell(current.chipSize) + "` |",
      "| chip-radius | `" + (current.chipShape === "soft" ? "8px" : "3px") + "` |",
      "| plot-corners | `" + mdCell(current.plotRadius) + "px` |",
      "",
      "### Typography",
      "",
      "| Token | Value |",
      "| --- | --- |",
      "| type | `" + mdCell(current.type) + "` |",
      "| font | `" + mdCell(fontStack) + "` |",
      "| font-size | `" + mdCell(current.fontSize) + "px` |",
      "| heading-scale | `" + mdCell(current.headingScale) + "%` |",
      "| number-scale | `" + mdCell(current.numberScale) + "%` |",
      "",
      "### Spacing / density",
      "",
      "| Token | Value |",
      "| --- | --- |",
      "| density | `" + mdCell(current.density) + "` |",
      "| edge-padding | `" + mdCell(current.edgePad) + "px` |",
      "| row-gap | `" + mdCell(current.rowGap) + "px` |",
      "",
      "### Plot settings",
      "",
      "| Token | Value |",
      "| --- | --- |",
      "| graph | `" + mdCell(current.graph) + "` |",
      "| chart-height | `" + mdCell(current.chartHeight) + "%` |",
      "| line-width | `" + mdCell(current.lineWidth) + "` |",
      "| dot-size | `" + mdCell(current.dotSize) + "` |",
      "| bar-gap | `" + mdCell(current.barGap) + "%` |",
      "| smoothing | `" + mdCell(current.smoothing) + "%` |",
      "| gridlines | `" + mdCell(current.gridlines) + "` |",
      "| axis-labels | `" + mdCell(current.axisLabels) + "` |",
      "| legend | `" + mdCell(current.legendPos) + "` |",
      "",
      "## Favorites and comments",
      ""
    ];
    if (!rows.length) {
      lines.push("No ♥s or comments yet.");
    } else {
      lines.push(hearts.length + " ♥ · " + rows.length + " commented sections");
      lines.push("");
      rows.forEach(function (row) {
        lines.push("- `" + mdCell(row.key) + "`" + (row.fav ? " ♥" : "") + (row.label && row.label !== row.key ? " · " + mdCell(row.label) : "") + (row.text ? ": " + mdCell(row.text) : "") + (row.style ? " [" + mdCell(row.style) + "]" : "") + (row.status && row.status !== "current" ? " _(" + mdCell(row.status) + ")_" : ""));
      });
    }
    lines.push("");
    return lines.join("\n");
  }
  function downloadTextFile(filename, text) {
    if (typeof Blob === "undefined" || typeof URL === "undefined" || !URL.createObjectURL) return false;
    var blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.rel = "noopener";
    document.body.appendChild(link);
    if (link.click) link.click();
    if (link.remove) link.remove();
    else if (document.body.removeChild) document.body.removeChild(link);
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    return true;
  }
  function exportStyleSpec() {
    var text = styleSpecMarkdown();
    var downloaded = false;
    try { downloaded = downloadTextFile("STYLE-SPEC.md", text); } catch (e) { downloaded = false; }
    function done(copied) {
      copyStatus.textContent = downloaded
        ? (copied ? "Downloaded STYLE-SPEC.md · Markdown copied." : "Downloaded STYLE-SPEC.md.")
        : (copied ? "Copied STYLE-SPEC.md Markdown." : "STYLE-SPEC.md ready.");
      window.clearTimeout(copyTimer);
      copyTimer = window.setTimeout(function () { copyStatus.textContent = ""; }, 2500);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }).catch(function () {
        fallbackCopy(text, function () { done(true); });
      });
      return;
    }
    fallbackCopy(text, function () { done(true); });
  }

  /* v25/v26: revision review — old comments move to history on changed sections */
  function cleanRevisions(src) {
    var byId = {};
    (Array.isArray(src) ? src : []).forEach(function (r) {
      if (!r || !r.id || !r.section) return;
      byId[String(r.id).slice(0,80)] = {
        id: String(r.id).slice(0,80), section: String(r.section).slice(0,80),
        label: String(r.label || r.section).slice(0,100), date: String(r.date || "").slice(0,20),
        style: String(r.style || "").slice(0,80), fav: r.fav === true,
        text: String(r.text || "").slice(0,500), commentUpdatedAt: String(r.commentUpdatedAt || ""),
        changed: r.changed === true,
        changes: (Array.isArray(r.changes) ? r.changes : []).slice(0,8).map(function(x){return String(x).slice(0,160);}),
        then: String(r.then || "").slice(0,200), now: String(r.now || "").slice(0,200),
        reviewed: r.reviewed === true, reviewedAt: String(r.reviewedAt || ""),
        history: (Array.isArray(r.history) ? r.history : []).slice(-20).map(function(h){return {text:String((h&&h.text)||"").slice(0,500),fav:!!(h&&h.fav),updatedAt:String((h&&h.updatedAt)||"")};}),
        updatedAt: String(r.updatedAt || "")
      };
    });
    REVISION_SEED.forEach(function (seed) {
      if (!byId[seed.id]) { byId[seed.id] = JSON.parse(JSON.stringify(seed)); return; }
      var r = byId[seed.id];
      if (seed.fav && !r.history.length && r.text === seed.text) r.fav = true; /* never lose a heart */
      if (!r.changes.length) r.changes = seed.changes.slice();
      if (!r.then) r.then = seed.then; if (!r.now) r.now = seed.now;
      if (!r.label || r.label === r.section) r.label = seed.label;
    });
    return REVISION_SEED.map(function(seed){return byId[seed.id];}).concat(Object.keys(byId).filter(function(id){return !REVISION_SEED.some(function(x){return x.id===id;});}).map(function(id){return byId[id];}));
  }
  function migrateRevisionComments(comments, revisions) {
    revisions.forEach(function (r) {
      if (!r.changed) return;
      var c = comments[r.section]; if (!c) return;
      var isSeed = (c.text || "") === r.text && !!c.fav === !!r.fav && String(c.updatedAt || "") <= String(r.commentUpdatedAt || "9999");
      if (isSeed) delete comments[r.section];
      else if (!c.revisionId) c.revisionId = r.id;
    });
    return comments;
  }
  function revisionQueue() { return (state.revisions || []).filter(function(r){return revShowReviewed || !r.reviewed;}); }
  function updateRevisionComment(r, text) {
    var now = new Date().toISOString();
    r.history = r.history || [];
    if (r.text || r.fav) r.history.push({ text: r.text || "", fav: !!r.fav, updatedAt: r.commentUpdatedAt || r.updatedAt || now });
    r.text = String(text || "").trim().slice(0,500); r.commentUpdatedAt = now; r.updatedAt = now;
    state.comments[r.section] = { fav: !!r.fav, text: r.text, style: styleLabel(), updatedAt: now, revisionId: r.id };
    persist(); renderComments(); renderRevisions();
  }
  function renderRevisions() {
    var host = document.getElementById("revisionSlider"); if (!host) return;
    if (!Array.isArray(state.revisions) || state.revisions.length < REVISION_SEED.length) state.revisions = cleanRevisions(state.revisions);
    if (typeof revIndex !== "number" || !isFinite(revIndex)) revIndex = 0;
    var queue = revisionQueue(), total = (state.revisions || []).length;
    var done = (state.revisions || []).filter(function(r){return r.reviewed;}).length;
    revIndex = Math.min(Math.max(0, revIndex), Math.max(0, queue.length - 1));
    if (!queue.length) {
      host.innerHTML = '<div class="rev-empty">✓ All ' + total + ' revisions reviewed</div>' +
        '<div class="rev-bar"><button type="button" data-rev-act="show">Show reviewed</button><span>' + done + ' / ' + total + ' reviewed</span><button type="button" data-rev-act="reset">Reset</button></div>';
      bindRevisionBar(host); return;
    }
    var r = queue[revIndex], esc = mockEsc;
    host.innerHTML =
      '<article class="rev-card" data-rev-id="' + esc(r.id) + '">' +
      '<div class="rev-head"><b>' + esc(r.label) + '</b><span>' + esc(r.date) + (r.style ? ' · ' + esc(r.style) : '') + '</span>' +
      '<em class="' + (r.changed ? 'rev-changed' : 'rev-kept') + '">' + (r.changed ? 'changed' : 'kept ♥') + '</em>' +
      '<button type="button" class="rev-heart' + (r.fav ? ' is-on' : '') + '" data-rev-act="heart" aria-label="Heart ' + esc(r.label) + '">♥</button></div>' +
      '<div class="rev-then-now"><div class="rev-pane rev-then"><span>THEN</span><p>' + esc(r.then) + '</p></div>' +
      '<div class="rev-pane rev-now"><span>NOW</span><p>' + esc(r.now) + '</p></div></div>' +
      '<div class="rev-comment"><span>Your comment' + (r.fav ? ' ♥' : '') + '</span><p>' + esc(r.text || '(heart only)') + '</p></div>' +
      '<ul class="rev-changes">' + r.changes.map(function(c){return '<li>' + esc(c) + '</li>';}).join("") + '</ul>' +
      (r.history && r.history.length ? '<details class="rev-history"><summary>History (' + r.history.length + ')</summary>' + r.history.map(function(h){return '<p>' + (h.fav ? '♥ ' : '') + esc(h.text || '(heart only)') + '</p>';}).join("") + '</details>' : '') +
      '<label class="rev-update"><span>Update comment</span><textarea id="revText" rows="2" maxlength="500" placeholder="New comment on the current look…"></textarea></label>' +
      '<div class="rev-actions"><button type="button" data-rev-act="save">Save update</button>' +
      '<button type="button" data-rev-act="reviewed">' + (r.reviewed ? '↩ Unreview' : '✓ Reviewed') + '</button></div>' +
      '</article>' +
      '<div class="rev-bar"><button type="button" data-rev-act="prev">‹ Prev</button><span>' + (revIndex + 1) + ' / ' + queue.length + ' · ' + done + ' reviewed</span><button type="button" data-rev-act="next">Next ›</button></div>' +
      '<div class="rev-subbar"><button type="button" data-rev-act="show">' + (revShowReviewed ? 'Hide reviewed' : 'Show reviewed') + '</button><button type="button" data-rev-act="reset">Reset reviewed</button></div>';
    bindRevisionBar(host);
    var card = host.querySelector(".rev-card"), x0 = null;
    if (!card) return;
    card.addEventListener("touchstart", function(e){ x0 = e.touches[0].clientX; }, {passive:true});
    card.addEventListener("touchend", function(e){
      if (x0 == null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) < 45) return;
      revIndex = Math.min(queue.length - 1, Math.max(0, revIndex + (dx < 0 ? 1 : -1))); renderRevisions();
    }, {passive:true});
  }
  function bindRevisionBar(host) {
    host.querySelectorAll("[data-rev-act]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var queue = revisionQueue(), r = queue[revIndex], act = btn.dataset.revAct, now = new Date().toISOString();
        if (act === "prev") revIndex = Math.max(0, revIndex - 1);
        else if (act === "next") revIndex = Math.min(queue.length - 1, revIndex + 1);
        else if (act === "show") { revShowReviewed = !revShowReviewed; revIndex = 0; }
        else if (act === "reset") { state.revisions.forEach(function(x){x.reviewed=false;x.reviewedAt="";}); revIndex = 0; persist(); }
        else if (r && act === "heart") { r.fav = !r.fav; r.updatedAt = now; var c = state.comments[r.section] || {text:""}; c.fav = r.fav; c.style = styleLabel(); c.updatedAt = now; c.revisionId = r.id; state.comments[r.section] = c; persist(); renderComments(); }
        else if (r && act === "save") { var ta = document.getElementById("revText"); if (ta && ta.value.trim()) { updateRevisionComment(r, ta.value); return; } }
        else if (r && act === "reviewed") { r.reviewed = !r.reviewed; r.reviewedAt = r.reviewed ? now : ""; r.updatedAt = now; persist(); }
        renderRevisions();
      });
    });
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
          var cur = state.comments[key] || {}; cur.fav = !cur.fav; cur.style = styleLabel(); cur.revisionId = (state.revisions.filter(function(r){return r.section===key;}).slice(-1)[0]||{}).id || cur.revisionId || ""; cur.updatedAt = new Date().toISOString();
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
      /* v26: ALL comments incl. changed-section ones held in revisions —
         clearing them from live comments must not look like they were lost. */
      var esc2 = function (x) { return String(x || "").replace(/&/g, "&amp;").replace(/</g, "&lt;"); };
      var seen = {}, rows = [];
      (state.revisions || []).forEach(function (r) {
        seen[r.section] = 1;
        var c = (state.comments || {})[r.section];
        var status, fav, text;
        if (c && (c.fav || c.text) && String(c.updatedAt || "") > String(r.commentUpdatedAt || "")) {
          status = r.history && r.history.length ? "updated ✓ · old in revision history" : "current";
          fav = !!c.fav || !!r.fav; text = c.text || r.text;
        } else if (r.changed) {
          status = "changed — awaiting your update in Revisions ↑";
          fav = !!r.fav; text = r.text;
        } else {
          status = "current"; fav = !!r.fav || !!(c && c.fav); text = (c && c.text) || r.text;
        }
        rows.push({ k: r.section, fav: fav, text: text, status: status });
      });
      Object.keys(state.comments || {}).sort().forEach(function (k) {
        var c = state.comments[k];
        if (!seen[k] && c && (c.fav || c.text)) rows.push({ k: k, fav: !!c.fav, text: c.text, status: "current" });
      });
      var hearts = rows.filter(function (x) { return x.fav; }).length;
      list.innerHTML = rows.length ? "<b>My comments · " + rows.length + " · " + hearts + " ♥</b>" + rows.map(function (x) {
        return "<span>" + esc2(x.k) + (x.fav ? " ♥" : "") + (x.text ? ": " + esc2(x.text) : "") +
          ' <em class="comment-status">' + esc2(x.status) + "</em></span>";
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
      var cur = state.comments[key] || {}; cur.text = ta.value.trim(); cur.style = styleLabel(); cur.revisionId = (state.revisions.filter(function(r){return r.section===key;}).slice(-1)[0]||{}).id || cur.revisionId || ""; cur.updatedAt = new Date().toISOString();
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
        "--number-scale": String((current.numberScale || 100) / 100),
        "--chart-height": String((current.chartHeight || 100) / 100),
        "--line-width": String(current.lineWidth || 2),
        "--plot-radius": (current.plotRadius != null ? current.plotRadius : 8) + "px"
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
    renderRevisions();
    paintMockPlots();
    if (window.StyleLayouts && document.getElementById("layoutStage")) StyleLayouts.refresh();
    if (window.StylePreviewLayouts && document.getElementById("previewLayoutPicker")) StylePreviewLayouts.refresh();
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
    if (area.select) area.select();
    try { document.execCommand("copy"); } catch (e) { /* the sentence is still on screen */ }
    if (area.remove) area.remove();
    else if (document.body && document.body.removeChild) document.body.removeChild(area);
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
        revisions: state.revisions,
        layoutFavs: state.layoutFavs,
        layoutViewFavs: state.layoutViewFavs,
        layoutView: state.layoutView,
        layoutData: state.layoutData === "bench" ? "bench" : "habits",
        previewLayout: state.previewLayout || "current",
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
      revisions: [],
      layoutFavs: [],
      layoutViewFavs: [],
      layoutView: "scroll",
      layoutData: "habits",
      previewLayout: "current",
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
          out[String(k).slice(0, 80)] = { fav: c.fav === true, text: String(c.text || "").slice(0, 500), style: String(c.style || "").slice(0, 80), updatedAt: String(c.updatedAt || ""), revisionId: String(c.revisionId || "").slice(0, 80) };
        });
        return out;
      })(),
      revisions: cleanRevisions(data.revisions),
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
      })(),
      previewLayout: (function () {
        var id = data.previewLayout;
        return window.StylePreviewLayouts && StylePreviewLayouts.ids[id] ? id : "current";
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
    target.gridlines = src.gridlines === "off" ? "off" : "on";
    target.axisLabels = src.axisLabels === "off" ? "off" : "on";
    target.legendPos = ["top","bottom","off"].indexOf(src.legendPos) >= 0 ? src.legendPos : "bottom";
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
  function applyRefStarter(id, layout, colors, type) {
    state.current = cloneBase();
    state.current.starter = id;
    state.current.colors = Object.assign({}, colors);
    if (type) state.current.type = type;
    state.previewLayout = layout;
  }
  function starterList() {
    var list = [{ id: "habits2", label: "Habits 2.0", font: FONTS.system, colors: HABITS2_COLORS,
      apply: function () { state.current = cloneBase(); state.previewLayout = "current"; } }];
    [
      ["ref:eloyb", "eloyb", "eloyb", { paper: "#101010", surface: "#1a1a1a", ink: "#f3f3f3", muted: "#b0b0b0", accent: "#e8ff47", chart: "#e8ff47" }, "system"],
      ["ref:refero", "Refero", "refero", { paper: "#121212", surface: "#1c1c1c", ink: "#f5f5f5", muted: "#a3a3a3", accent: "#7dd3fc", chart: "#7dd3fc" }, "system"],
      ["ref:mobbin", "Mobbin", "mobbin", { paper: "#f5f5f7", surface: "#ffffff", ink: "#111111", muted: "#6e6e73", accent: "#007aff", chart: "#34c759" }, "system"],
      ["ref:awwwards", "Awwwards", "awwwards", { paper: "#ffffff", surface: "#ffffff", ink: "#111111", muted: "#5c5c5c", accent: "#111111", chart: "#111111" }, "serif"],
      ["ref:cosmos", "Cosmos", "cosmos", { paper: "#f7f7f5", surface: "#ffffff", ink: "#161616", muted: "#6b6b6b", accent: "#161616", chart: "#161616" }, "system"],
      ["ref:fps", "60fps", "fps", { paper: "#f4f7fb", surface: "#ffffff", ink: "#0f172a", muted: "#64748b", accent: "#2563eb", chart: "#2563eb" }, "system"]
    ].forEach(function (row) {
      list.push({ id: row[0], label: row[1], font: FONTS[row[4]] || FONTS.system, colors: row[3],
        apply: function () { applyRefStarter(row[0], row[2], row[3], row[4]); } });
    });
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
