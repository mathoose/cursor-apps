const fs=require("fs"),path=require("path");
const h=fs.readFileSync(path.join(__dirname,"index.html"),"utf8");
const feed=JSON.parse(fs.readFileSync(path.join(__dirname,"feed.json"),"utf8"));
let f=0;function c(n,x){console.log((x?"PASS ":"FAIL ")+n);if(!x)f++}
c("back arrow home",h.includes('aria-label="Back to apps home"'));
c("tabs feed/prints/projects",h.includes('data-tab="feed"')&&h.includes('data-tab="prints"')&&h.includes('data-tab="projects"')&&h.includes('3D Prints'));
c("filters all/apps/3d",h.includes("'All'")&&h.includes("'Apps'")&&h.includes("'3D print'"));
c("project tag chips",h.includes("data-tag")&&h.includes("tagFilter"));
c("tags rendered",h.includes('class="tag')&&h.includes("3d-print"));
c("compact rows",h.includes("padding:4px 6px"));
c("version v3",h.includes("v3 · Dec 13, 2026"));
c("feed entries",feed.entries.length>=16);
c("entry shape",feed.entries.every(e=>e.date&&e.title&&e.project&&Array.isArray(e.tags)&&e.status&&e.summary&&"link"in e&&"icon"in e));
c("print entries tagged",feed.entries.filter(e=>e.tags.includes("3d-print")).length>=7);
c("app entries tagged",feed.entries.filter(e=>e.tags.includes("app")).length>=8);
["Milwaukee Toilet Paper Holder","GridShelf","Spool Core","Printer Calibration"].forEach(p=>c("print "+p,feed.entries.some(e=>e.project===p&&e.tags.includes("3d-print"))));
c("no invented hoopla links",!JSON.stringify(feed).includes("hoopla://"));
if(f)process.exit(1);console.log("ALL PASS");
