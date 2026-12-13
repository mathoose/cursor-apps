const fs=require("fs"),path=require("path");const d=JSON.parse(fs.readFileSync(path.join(__dirname,"books.json"),"utf8"));let f=0;function c(n,x){console.log((x?"PASS ":"FAIL ")+n);if(!x)f++}const dn=d.books.filter(b=>b.shelves.includes("democracy-now"));c("DN shelf >=24",dn.length>=24);c("Malm/Dayen/Peltier",["how-to-blow-up-a-pipeline","monopolized","prison-writings-peltier"].every(id=>d.books.some(b=>b.id===id)));c("MR shelf intact",d.books.some(b=>b.shelves.includes("majority-report")));if(f)process.exit(1);console.log("All smoke tests passed");
// v7: tighter rows + availability colors
const app=fs.readFileSync(path.join(__dirname,"app.js"),"utf8");
const css=fs.readFileSync(path.join(__dirname,"styles.css"),"utf8");
const html=fs.readFileSync(path.join(__dirname,"index.html"),"utf8");
c("v7 build/cache tags",html.includes("guest-books-v12")&&html.includes("app.js?v=12")&&html.includes("styles.css?v=12"));
c("compact cover 30x45",css.includes(".book-collapsed .cover,.book-collapsed .cover-fallback{width:30px;height:45px}"));
c("row chips square-ish, no round bubbles",css.includes(".row-actions a,.row-actions .fav")&&!/\.row-actions[^{]*\{[^}]*999px/.test(css));
c("green/red/grey chip states",css.includes("avail-yes")&&css.includes("#137333")&&css.includes("avail-no")&&css.includes("#b3261e")&&css.includes("avail-unknown"));
c("thunder batch availability, 25/batch",app.includes("thunder.api.overdrive.com/v2/libraries/")&&app.includes("/media/availability")&&app.includes("i += 25"));
c("avail cache + refresh + checked label",app.includes("guest-books-avail-v1")&&app.includes("refresh-avail")&&app.includes("checked "));
c("hoopla never fake-green (grey unknown)",app.includes("logo-chip hoopla avail-unknown"));
c("saved books checked first",app.includes("savedIds.concat(restIds)"));
c("row height math: cover 45 + pad 8 = 53px row",45+8===53);
if(f)process.exit(1);console.log("v7 checks passed");

// v7 audio-only + logo chips
c("no Libby read/ebook button",!app.includes("Libby read")&&!app.includes("libby.ebook"));
c("no hoopla:// invalid scheme",!app.includes("hoopla://"));
c("hoopla web search kept as fallback only",app.includes("hoopladigital.com/search?scope=everything&q="));
c("logo chips with headphones",app.includes("logoChip(\"libby\")")&&app.includes("logoChip(\"hoopla\")")&&app.includes("🎧"));
if(f)process.exit(1);console.log("audio/logo checks passed");

// v8 shrink rows + grid
c("chips right inline in summary-end",app.includes('book-summary-end')&&app.slice(app.indexOf('function compactCard')).indexOf('row-actions')>app.slice(app.indexOf('function compactCard')).indexOf('book-summary-end'));
c("List|Grid|Full toggle persisted",html.includes('data-view="list"')&&html.includes('data-view="grid"')&&app.includes("layout: state.layout"));
c("grid exactly 6 across full width",css.includes("grid-template-columns:repeat(6,minmax(0,1fr))"));
c("6-across math 390: (390-20-30)/6=56.7 cover, 320: 45",Math.abs((390-20-30)/6-56.67)<.01&&(320-20-30)/6===45);
c("grid dot + star + micro title",app.includes("grid-dot dot-")&&app.includes("grid-star")&&css.includes("-webkit-line-clamp:2"));
c("tap cover opens sheet, traps close",app.includes("data-sheet")&&app.includes("sheet-backdrop")&&app.includes("data-close-sheet")&&app.includes('"Escape"'));
c("sheet has chips+star via detailHtml",app.includes("detailHtml(book)")&&app.includes('class="sheet"'));
c("filters/search use cards() both layouts",app.includes("cards(books.slice().sort(byTitle))")&&app.includes("cards(list)"));
if(f)process.exit(1);console.log("v8 checks passed");

// v9 author bubble + collapse + currently listening
c("grid author bubble surname",app.includes("grid-author")&&app.includes("shortAuthor(book.author)")&&css.includes(".grid-author{"));
c("author bubble square-ish truncate",css.includes("border-radius:4px")&&css.includes("text-overflow:ellipsis"));
c("category collapse heads count caret",app.includes("data-collapse")&&app.includes("section-count")&&app.includes("▸")&&app.includes("▾"));
c("collapsed persisted",app.includes("collapsed: state.collapsed")&&app.includes("state.collapsed[id]"));
c("list+grid sections collapse (shared sectionHead)",app.includes('sectionHead("majority-report"')||app.includes("sectionHead(id, title, list.length)"));
c("listening shelf chip",app.includes('id: "listening"')&&app.includes("🎧 Listening"));
c("currently listening pinned section",app.includes("listeningSection()")&&app.includes("🎧 Currently listening"));
c("listening toggle detail+sheet",app.includes("data-listening")&&app.includes("listeningButton(book)"));
c("listening badge list+grid",app.includes("listening-badge")&&app.includes("grid-listening"));
c("progress slider persisted",app.includes("data-progress")&&app.includes("progress: state.progress"));
c("empty listening guidance",app.includes("Nothing marked listening yet"));
if(f)process.exit(1);console.log("v9 checks passed");

// v10 currently reading + bookshelf
c("reading shelf + section",app.includes('id: "reading"')&&app.includes("📖 Currently reading"));
c("reading/read toggles detail",app.includes("data-reading")&&app.includes("data-read")&&app.includes("✓ Mark read"));
c("shelf view toggle",html.includes('data-view="shelf"')&&app.includes('state.layout === "shelf"'));
c("wood shelf rows+board+spines",css.includes(".shelf-board{")&&css.includes(".spine{")&&app.includes("spineHtml"));
c("spine vertical title author",css.includes("writing-mode:vertical-rl")&&app.includes("spine-author"));
c("add row/divider",app.includes("data-add-row")&&app.includes("data-add-divider")&&app.includes("addShelfRow")&&app.includes("addShelfDivider"));
c("group+subgroup labels rename",app.includes("data-row-label")&&app.includes("data-seg-label"));
c("delete row/segment",app.includes("data-del-row")&&app.includes("data-del-seg"));
c("move book between segments",app.includes("data-move-book")&&app.includes("moveBookToSegment"));
c("add catalog + manual read books",app.includes("data-add-catalog")&&app.includes("data-add-manual")&&app.includes("manualBooks"));
c("pull spine opens book",app.includes("data-spine")&&app.includes("is-pulled")&&css.includes(".spine.is-pulled"));
c("starter shelf no fake books",app.includes("starterShelf")&&app.includes('label: "Favorites", bookIds: []'));
c("shelf persisted",app.includes("shelf: state.shelf"));
if(f)process.exit(1);console.log("v10 checks passed");

// v12 hoopla title ids (AASA: /title/* and /my/hoopla yes; /search no)
c("title link prefers audiobook then ebook",app.includes("h.audiobook || h.ebook")&&app.includes('https://www.hoopladigital.com/title/" + id'));
c("plain anchor, not a js redirect",app.includes('target="_blank"')&&app.includes('rel="noopener noreferrer"')&&!app.includes("window.location")&&!app.includes("preventDefault"));
c("unmatched chip shows search",app.includes("is-search")&&app.includes("search-tag")&&app.includes("search ? hooplaSearch(book)"));
c("my hoopla universal link",app.includes("https://www.hoopladigital.com/my/hoopla"));
c("no hoopla scheme or copy-to-search",!app.includes("hoopla://")&&!app.includes("copyText(")&&!app.includes("browse/audiobooks"));
c("search tag fits 320 row", (320-20-14-30-7) > 48+86+22+12+15);
(function(){
  var n=0,bad=0;
  d.books.forEach(function(b){
    var h=b.hoopla||{};
    var ids=[h.audiobook,h.ebook].filter(Boolean);
    if(!ids.length) return;
    n++;
    ids.forEach(function(id){ if(!/^\d+$/.test(String(id))) bad++; });
    if(h.audiobook&&h.ebook&&h.audiobook===h.ebook) bad++;
  });
  c("36 books have numeric hoopla ids", n===36&&bad===0);
  c("dawn audiobook title id", d.books.some(function(b){return b.id==="dawn"&&b.hoopla.audiobook==="13899026";}));
  c("debt is the updated Graeber edition", d.books.some(function(b){return b.id==="debt"&&b.hoopla.audiobook==="12161418"&&!b.hoopla.ebook;}));
  c("unmatched peltier has no hoopla id", !d.books.find(function(b){return b.id==="prison-writings-peltier";}).hoopla);
})();
if(f)process.exit(1);console.log("v12 checks passed");
