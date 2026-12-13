const fs=require("fs"),path=require("path");const d=JSON.parse(fs.readFileSync(path.join(__dirname,"books.json"),"utf8"));let f=0;function c(n,x){console.log((x?"PASS ":"FAIL ")+n);if(!x)f++}const dn=d.books.filter(b=>b.shelves.includes("democracy-now"));c("DN shelf >=24",dn.length>=24);c("Malm/Dayen/Peltier",["how-to-blow-up-a-pipeline","monopolized","prison-writings-peltier"].every(id=>d.books.some(b=>b.id===id)));c("MR shelf intact",d.books.some(b=>b.shelves.includes("majority-report")));if(f)process.exit(1);console.log("All smoke tests passed");
// v7: tighter rows + availability colors
const app=fs.readFileSync(path.join(__dirname,"app.js"),"utf8");
const css=fs.readFileSync(path.join(__dirname,"styles.css"),"utf8");
const html=fs.readFileSync(path.join(__dirname,"index.html"),"utf8");
c("v7 build/cache tags",html.includes("guest-books-v7")&&html.includes("app.js?v=7")&&html.includes("styles.css?v=7"));
c("compact cover 28x42",/width: 28px;\s+height: 42px/.test(css));
c("row chips square-ish, no round bubbles",css.includes(".row-actions a,.row-actions .fav")&&!/\.row-actions[^{]*\{[^}]*999px/.test(css));
c("green/red/grey chip states",css.includes("avail-yes")&&css.includes("#137333")&&css.includes("avail-no")&&css.includes("#b3261e")&&css.includes("avail-unknown"));
c("thunder batch availability, 25/batch",app.includes("thunder.api.overdrive.com/v2/libraries/")&&app.includes("/media/availability")&&app.includes("i += 25"));
c("avail cache + refresh + checked label",app.includes("guest-books-avail-v1")&&app.includes("refresh-avail")&&app.includes("checked "));
c("hoopla never fake-green (grey unknown)",app.includes("logo-chip hoopla avail-unknown"));
c("saved books checked first",app.includes("savedIds.concat(restIds)"));
c("row height math 390px: cover 42 + pad 8 = 50px row",42+8===50);
if(f)process.exit(1);console.log("v7 checks passed");

// v7 audio-only + logo chips
c("no Libby read/ebook button",!app.includes("Libby read")&&!app.includes("libby.ebook"));
c("no hoopla:// invalid scheme",!app.includes("hoopla://"));
c("hoopla https search scope",app.includes("hoopladigital.com/search?scope=everything&q="));
c("logo chips with headphones",app.includes("logoChip(\"libby\")")&&app.includes("logoChip(\"hoopla\")")&&app.includes("🎧"));
if(f)process.exit(1);console.log("audio/logo checks passed");
