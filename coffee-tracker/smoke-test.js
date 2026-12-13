const fs=require("fs"),path=require("path");
const app=fs.readFileSync(path.join(__dirname,"app.js"),"utf8");
const html=fs.readFileSync(path.join(__dirname,"index.html"),"utf8");
const css=fs.readFileSync(path.join(__dirname,"styles.css"),"utf8");
const api=require(path.join(__dirname,"app.js"));
let f=0;function c(n,x){console.log((x?"PASS ":"FAIL ")+n);if(!x)f++}
const items=[
 {id:"a",brand:"SToK",name:"48oz",category:"Cold Brew",size:48,per_oz:.146,onSale:true,current:true},
 {id:"b",brand:"La Colombe",name:"48oz",category:"Cold Brew",size:48,per_oz:.156,onSale:true,current:true},
 {id:"c",brand:"Small",name:"11oz",category:"Cold Brew",size:11,per_oz:.10,onSale:false,current:true},
 {id:"d",brand:"Big",name:"64oz",category:"Cold Brew",size:64,per_oz:.17,onSale:false,current:true},
 {id:"e",brand:"Chobani",name:"cup",category:"Yogurt",size:6.7,per_oz:.224,onSale:true,current:true}];
const g=api.groupCategories(items);
c("coffee label",g[0].label==="Coffee"&&g[1].label==="Yogurt");
c("best+sale count",g[0].best.id==="c"&&g[0].saleCount===2);
const cheap=api.cheapestNonFav(g[0].items,{a:true},4);
c("cheapest non-fav same/larger only",cheap.map(i=>i.id).join()==="b,d");
c("no favs cheapest all",api.cheapestNonFav(g[0].items,{},2)[0].id==="c");
c("expand see-more sheet",app.includes("data-cat")&&app.includes("see more")&&app.includes("openDetail")&&app.includes("histChart"));
c("quest placeholder",app.includes("Quest Bars")&&app.includes("not tracked yet"));
c("favs preserved key",app.includes("coffee-tracker-v1")&&app.includes("d.favorites"));
c("contrast dark on white card",css.includes(".pcard{")&&css.includes("color:#0f172a"));
c("sheet close esc backdrop",app.includes("Escape")&&app.includes("e.target === sheet"));
c("v5 tags",html.includes("app.js?v=5")&&html.includes("styles.css?v=5"));
c("empty placeholder safe",api.groupCategories([]).length===0);
if(f)process.exit(1);console.log("All smoke tests passed");
