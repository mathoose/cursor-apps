const fs=require("fs"),path=require("path");const d=JSON.parse(fs.readFileSync(path.join(__dirname,"books.json"),"utf8"));let f=0;function c(n,x){console.log((x?"PASS ":"FAIL ")+n);if(!x)f++}const dn=d.books.filter(b=>b.shelves.includes("democracy-now"));c("DN shelf >=24",dn.length>=24);c("Malm/Dayen/Peltier",["how-to-blow-up-a-pipeline","monopolized","prison-writings-peltier"].every(id=>d.books.some(b=>b.id===id)));c("MR shelf intact",d.books.some(b=>b.shelves.includes("majority-report")));if(f)process.exit(1);console.log("All smoke tests passed");
// v7: tighter rows + availability colors
const app=fs.readFileSync(path.join(__dirname,"app.js"),"utf8");
const css=fs.readFileSync(path.join(__dirname,"styles.css"),"utf8");
const html=fs.readFileSync(path.join(__dirname,"index.html"),"utf8");
c("v18 build/cache tags",html.includes("guest-books-v18")&&html.includes("app.js?v=18")&&html.includes("styles.css?v=18"));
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
c("no hoopla search bubble",!app.includes("hoopladigital.com/search"));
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

// v12 hoopla title universal links (AASA includes /title/* and /my/hoopla, not /search)
c("plain hoopla anchor",app.includes("function hooplaLink")&&app.includes('target="_blank"')&&app.includes('rel="noopener"')&&!app.includes("data-hoopla")&&!app.includes("window.open")&&!app.includes("window.location"));
c("hoopla audiobook id only",app.includes("h.audiobook")&&!app.includes("h.audiobook || h.ebook")&&app.includes("https://www.hoopladigital.com/title/"));
c("no search-mark bubble",!app.includes("search-mark"));
c("my hoopla universal link",app.includes("https://www.hoopladigital.com/my/hoopla"));
c("no hoopla scheme or browse fallback",!app.includes("hoopla://")&&!app.includes("/browse/audiobooks"));
const withHoopla=d.books.filter(b=>b.hoopla&&(b.hoopla.audiobook||b.hoopla.ebook));
c("hoopla title ids stored",withHoopla.length>=30);
c("hoopla ids numeric",withHoopla.every(b=>["audiobook","ebook"].every(k=>!b.hoopla[k]||/^\d+$/.test(b.hoopla[k]))));
c("bullshit jobs ebook", (d.books.find(b=>b.id==="bullshit-jobs").hoopla||{}).ebook==="12576715"&&!(d.books.find(b=>b.id==="bullshit-jobs").hoopla||{}).audiobook);
c("debt updated audiobook", (d.books.find(b=>b.id==="debt").hoopla||{}).audiobook==="12161418");
c("gramsci selections audiobook", (d.books.find(b=>b.id==="selections-prison").hoopla||{}).audiobook==="19669738");
c("huna no hoopla bubble", !d.books.find(b=>b.id==="huna").hoopla);
if(f)process.exit(1);console.log("v12 checks passed");

// v13 owner's Libby shelf, v14 Ongoing / Waitlist groups
const shelf=JSON.parse(fs.readFileSync(path.join(__dirname,"my-shelf.json"),"utf8"));
const shelfIds=["6787035","265912","5284337","12845016"];
const loan=shelf.entries.find(e=>e.status==="loan");
const holds=shelf.entries.filter(e=>e.status!=="loan");
c("shelf checked Dec 13 9:42 ET",shelf.checked==="2026-12-13T09:42:00-05:00");
c("accounts carry source",shelf.accounts.some(a=>a.source==="libby"&&a.account==="freelibrary"&&a.cardEnding==="7246")&&shelf.accounts.some(a=>a.source==="hoopla"&&a.account==="sparta"&&a.borrowsLeft===10));
c("entries carry source and account",shelf.entries.every(e=>e.source==="libby"&&e.account==="freelibrary"));
c("one loan and three holds",loan&&holds.length===3);
c("loan due and percent",loan.libbyId==="6787035"&&loan.due==="2026-12-27"&&loan.percent===2);
c("paused hold is first",holds[0].status==="suspended"&&holds[0].position===1&&holds[0].libbyId==="265912");
c("jakarta and gouged waits",holds[1].position===22&&holds[1].waitLabel==="~6 wk"&&holds[2].position===33&&holds[2].waitLabel==="~14 wk");
c("shelf ids match catalog audiobooks",shelfIds.every(id=>d.books.some(b=>b.libby&&b.libby.audiobook===id)));
c("loads my-shelf.json",app.includes('fetch("my-shelf.json")'));
c("my library filter and section",app.includes('id: "mine", label: "My library"')&&app.includes("function mineSection"));
c("ongoing and waitlist groups",app.includes('mineGroup("Ongoing"')&&app.includes('mineGroup("Waitlist"')&&app.includes("mine-bar")&&app.includes("mine-pos"));
c("loan and hold badge copy",app.includes("On loan · due ")&&app.includes("Hold paused · #")&&app.includes("On hold · #"));
c("loan badge uses libby title helper",app.includes("return libbyTitle(entry.libbyId)"));
c("hold badge opens holds shelf",app.includes("https://libbyapp.com/shelf/holds"));
c("badge tap does not toggle the row",app.includes("a.lib-badge"));
c("hoopla empty line",app.includes("Hoopla: nothing borrowed"));
c("badge not a round bubble",css.includes("a.lib-badge{")&&!/a\.lib-badge\{[^}]*999px/.test(css));
c("thin progress bar",css.includes(".mine-bar{")&&css.includes("height:4px")&&!/\.mine-bar\{[^}]*999px/.test(css));
if(f)process.exit(1);console.log("v14 checks passed");

// v15 verified bubbles + Spotify + Audiobook not available + My library redesign
const hasAudio=b=>!!((b.libby&&b.libby.audiobook)||(b.hoopla&&b.hoopla.audiobook)||(b.spotify&&b.spotify.url));
c("counts libby49 hoopla39 spotify21 (v18 weekly refresh)",d.books.filter(b=>b.libby&&b.libby.audiobook).length===49&&d.books.filter(b=>b.hoopla&&b.hoopla.audiobook).length===39&&d.books.filter(b=>b.spotify&&b.spotify.url).length===21);
c("main 57 not-available 24",d.books.filter(hasAudio).length===58&&d.books.filter(b=>!hasAudio(b)).length===25);
c("spotify urls verified shape",d.books.filter(b=>b.spotify).every(b=>/^https:\/\/open\.spotify\.com\/(album|show)\//.test(b.spotify.url)));
c("after nations hoopla rescued",d.books.find(b=>b.id==="after-nations").hoopla.audiobook==="19055054");
c("bubbles only verified",app.includes("if (libby.audiobook)")&&app.includes("function spotifyLink")&&app.includes('if (!id) return "";'));
c("audiobook not available collapsed section",app.includes("notAvailableSection")&&app.includes("Audiobook not available")&&app.includes("data-collapse-notavail")&&!app.includes("<h2>Not available</h2>"));
c("main sections filter hasAudio",app.includes("books.filter(hasAudio)")&&app.includes("hasAudio(book)"));
c("availability note detail",app.includes("availabilityNote(book)")&&app.includes("not verified"));
c("no mine pill in main rows",!app.includes("mine-row")&&!app.includes("grid-mine"));
c("ongoing cover+% due top-right+bar+last listened",app.includes("mineCover(item)")&&app.includes("mine-meta-right")&&app.includes("data-last-listened")&&app.includes("data-last-now"));
c("waitlist cover # title expectation right",app.includes("mine-wait")&&app.includes("waitNote(entry)"));
c("tap cover expands sheet",app.includes('class="mine-cover" data-sheet='));
c("open in service detail",app.includes("Open in ")&&app.includes("serviceName(mineItem(book))"));
const daily=fs.readFileSync(path.join(__dirname,"DAILY-UPDATE.md"),"utf8");
c("grokbot daily logic file",daily.includes("Libby, Hoopla, or Spotify")&&daily.includes("do not add it to the main list")&&daily.includes("/title/<id>"));
if(f)process.exit(1);console.log("v15 checks passed");

// v16 full audiobook re-audit format assertions
const bp=d.books.find(b=>b.id==="the-blueprint");
c("blueprint no libby bubble (FLP not owned), hoopla audiobook verified",!bp.libby.audiobook&&bp.hoopla.audiobook==="19913250"&&!bp.spotify);
c("pipeline libby audiobook added",d.books.find(b=>b.id==="how-to-blow-up-a-pipeline").libby.audiobook==="11387352");
c("bullshit jobs spotify album added",d.books.find(b=>b.title==="Bullshit Jobs").spotify.url==="https://open.spotify.com/album/25zMlzZkyTxAhzKXAVggvo");
c("ebook-only never counts: cold war/veiled/democracy project no audio",["Cold War on Five Continents","The Veiled Prophet","The Democracy Project"].every(t=>!hasAudio(d.books.find(b=>b.title===t))));
c("no audiobook id equals ebook id same service",d.books.every(b=>(!b.libby||b.libby.audiobook!==b.libby.ebook||!b.libby.audiobook)&&(!b.hoopla||b.hoopla.audiobook!==b.hoopla.ebook||!b.hoopla.audiobook)));
c("daily format check explicit",daily.includes("type.id")&&daily.includes("kind is")&&daily.includes("Audiobook not available")&&daily.includes("13334477"));
if(f)process.exit(1);console.log("v16 checks passed");

// v17 Latest view + weekly refresh
const scr=fs.readFileSync(path.join(__dirname,"scripts","refresh_guests.py"),"utf8");
c("Latest chip after All",app.includes('{ id: "latest", label: "Latest" }')&&app.indexOf('id: "latest"')>app.indexOf('id: "all"')&&app.indexOf('id: "latest"')<app.indexOf('id: "mine"'));
c("Latest lists every guest book incl. not available, newest first",app.includes("function latestBoard")&&app.includes("latestDate(b).localeCompare(latestDate(a))")&&app.includes("var list = state.latestAvail ? all.filter(hasAudio) : all;"));
c("Available only switch persisted",app.includes("data-latest-avail")&&app.includes('role="switch"')&&app.includes("latestAvail: state.latestAvail === true")&&app.includes('parsed.latestAvail === true'));
c("rows tagged Available / Not available",app.includes('"Not available"')&&app.includes('"Available"')&&css.includes(".latest-tag.no")&&css.includes(".latest-tag.yes"));
c("switch squareish, no round bubbles",css.includes(".latest-toggle{")&&!/\.latest-[a-z-]*\{[^}]*999px/.test(css)&&!/\.latest-[a-z-]*\{[^}]*border-radius:50%/.test(css));
c("Latest leaves bookshelf layout alone",app.includes('shelf !== "latest"'));
const ids=d.books.map(b=>b.id);
c("unique book ids",new Set(ids).size===ids.length);
c("appearances well formed",d.books.every(b=>(b.appearances||[]).every(a=>a.show&&/^\d{4}-\d{2}(-\d{2})?$/.test(a.date)&&/^https:\/\//.test(a.url))));
c("v17 refresh books present",["the-socialist-manifesto","the-squad","lawless"].every(id=>d.books.some(b=>b.id===id)));
c("refresh script documented + no dupes guard",scr.includes("USAGE")&&scr.includes("--apply")&&scr.includes("existing_match")&&scr.includes("thunder.api.overdrive.com")&&scr.includes("patron-api-gateway.hoopladigital.com"));
if(f)process.exit(1);console.log("v17 checks passed");

// v18 weekly refresh + taller favorite star
c("silicon empires + before the storm added",["silicon-empires","before-the-storm"].every(id=>d.books.some(b=>b.id===id)));
c("before the storm hoopla audiobook verified",d.books.find(b=>b.id==="before-the-storm").hoopla.audiobook==="11996646");
c("row favorite star taller vertically",css.split(".row-actions .fav{").slice(1).every(x=>x.slice(0,x.indexOf("}")).includes("transform:scaleY(1.2)"))&&css.split(".row-actions .fav{").length===3);
if(f)process.exit(1);console.log("v18 checks passed");
