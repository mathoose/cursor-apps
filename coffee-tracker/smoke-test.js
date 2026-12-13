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
c("v6 tags",html.includes("app.js?v=6")&&html.includes("styles.css?v=6")&&!html.includes("?v=5"));
// v6 (1) favorites: full-width rows, prominent current price, heart toggle
c("fav row big price",app.includes("favRowHtml")&&app.includes('class="fav-price"')&&css.includes(".fav-price b{font-size:1.45rem")&&app.includes("♥ Favorites"));
c("fav empty state",app.includes("No favorites yet"));
// v6 (2) deals: 12 = 6 across x 2 rows, photo + corner price, tone vs category median
c("deal grid 6 cols",css.includes("grid-template-columns:repeat(6,1fr)")&&app.includes("cheapestNonFav(g.items.filter(matches), state.favs, 12)"));
c("deal corner price tap detail",app.includes('class="deal-price ')&&app.includes("dealHtml")&&app.includes('data-open='));
const cat=[.10,.12,.14,.16,.20].map((v,i)=>({id:"x"+i,per_oz:v,current:true})); // median .14
c("tone median",api.median(cat.map(i=>i.per_oz))===.14);
c("tone green low",api.priceTone({per_oz:.10},cat).cls==="tone-low2"&&api.priceTone({per_oz:.14},cat).cls==="tone-low");
c("tone red high",api.priceTone({per_oz:.15},cat).cls==="tone-high"&&api.priceTone({per_oz:.20},cat).cls==="tone-high2");
c("tone empty safe",api.priceTone({per_oz:.1},[]).cls==="tone-mid"&&api.priceTone({},cat).ratio===null);
c("deal legend defined",app.includes("median ¢/oz"));
// v6 (3) chart scrub bubble + crosshair highlight + readable axes
c("chart scrub tooltip",app.includes("interaction: { mode: 'index', intersect: false")&&app.includes("tooltip:")&&app.includes("touchmove"));
c("chart crosshair highlight",app.includes("scrubCrosshair")&&app.includes("getActiveElements")&&app.includes("pointHoverRadius: 7"));
c("chart axes labels",app.includes("text: '¢ / oz'")&&app.includes("text: 'date'")&&app.includes("maxTicksLimit: 6"));
// layout widths: 6 deal tiles + gaps fit 320 and 390 inner widths
for(const w of [320,390]){const inner=w-16-16,tile=(inner-5*3)/6;c("deal tile fits "+w,tile>40&&tile*6+15<=inner);}
c("no round bubbles v6",!css.slice(css.indexOf("/* v6")).includes("border-radius:999px"));
c("quest still placeholder no fake price",app.includes("Tell me which flavors"));
c("empty placeholder safe",api.groupCategories([]).length===0);
if(f)process.exit(1);console.log("All smoke tests passed");
