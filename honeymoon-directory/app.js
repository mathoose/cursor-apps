(function(){
"use strict";
var KEY="honeymoon-directory-v1", cards=window.HONEYMOON_CARDS||[];
var CATS={site:["Sites & architecture","#b8860b"],sintra:["Sintra sights","#7c3aed"],coffee:["Coffee & cafés","#c2410c"],food:["Restaurants & drinks","#15803d"],trip:["Day trips","#2563eb"],stay:["Stays","#0f766e"]};
function catOf(c){return c.kind==="hotel"?"stay":c.category}
var state={notes:{},favorites:["place-pena-palace","place-quinta-da-regaleira"],reviewed:[]};
try{var saved=JSON.parse(localStorage.getItem(KEY)||"null");if(saved&&typeof saved==="object"&&!Array.isArray(saved))state=Object.assign(state,saved);}catch(e){}
if(!state.notes||typeof state.notes!=="object"||Array.isArray(state.notes))state.notes={};
if(!Array.isArray(state.favorites))state.favorites=[];
if(!Array.isArray(state.reviewed))state.reviewed=[];
state.favorites=state.favorites.filter(function(id,i){return typeof id==="string"&&state.favorites.indexOf(id)===i});
state.reviewed=state.reviewed.filter(function(id,i){return typeof id==="string"&&state.reviewed.indexOf(id)===i});
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch(e){}}
function $(id){return document.getElementById(id)} function esc(s){return String(s||"").replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function hasTag(c,t){return (c.tags||[]).indexOf(t)>=0}
function tagHtml(c){return (hasTag(c,"rooftop")?' <span class="tag">Rooftop</span>':"")+(hasTag(c,"airbnb")?' <span class="tag tag-airbnb">Airbnb</span>':"")}
function addrHtml(c){return c.address?'<p class="addr">'+esc(c.address)+"</p>":""}
function isFav(id){return state.favorites.indexOf(id)>=0} function isRev(id){return state.reviewed.indexOf(id)>=0}
function favRank(id){var i=state.favorites.indexOf(id);return i>=0?i+1:0}
function extraRank(id){var r=state.ranks||state.favRank||state.rank;if(!r)return 0;if(Array.isArray(r)){var i=r.indexOf(id);return i>=0?i+1:0}return r[id]!=null&&r[id]!==""?r[id]:0}
/* Seen once: reviewed OR favorited OR ranked all count as seen, so a
   favorite like Pena Palace (♥ #1) never reappears in To review.
   Un-favoriting/un-ranking a card that was never explicitly reviewed
   lets it return to the queue; explicit reviewed marks stay until reset. */
function isSeen(id){return isRev(id)||isFav(id)||!!extraRank(id)}
function seenCount(){return cards.filter(function(c){return isSeen(c.id)}).length}
function leftCount(){return cards.length-seenCount()}
function reviewSummaryText(){return leftCount()+" left to review · "+seenCount()+" seen (reviewed, favorited or ranked — each place shows once)"}
function toggleFav(id){var i=state.favorites.indexOf(id);if(i>=0)state.favorites.splice(i,1);else state.favorites.push(id);save();renderAll();}
var active={site:1,sintra:1,coffee:1,food:1,trip:1,stay:1}, rooftopOnly=0, airbnbOnly=0, query="";
var map=L.map("map").setView([38.7223,-9.1393],12);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"© OpenStreetMap contributors"}).addTo(map);
var markers={}, selectedId=null;
function pinIcon(c,i,sel){
 var col=CATS[catOf(c)][1], label=c.kind==="hotel"?(c.hotel&&c.hotel.total?((c.approx?"~":"")+"$"+Math.round(c.hotel.total)):"—"):(i+1);
 return L.divIcon({className:"",html:'<div class="pin'+(sel?" pin-sel":"")+'" style="--c:'+col+'">'+label+"</div>",iconSize:null});
}
cards.forEach(function(c,i){
 var m=L.marker([c.lat,c.lng],{icon:pinIcon(c,i,false),title:c.name+(c.hotel&&c.hotel.segment?" · "+c.hotel.segment:"")+(c.approx?" · approx location":"")}).addTo(map); m.on("click",function(){showDetail(c)}); markers[c.id]=m;
});
function highlightPin(c){
 selectedId=c.id;
 cards.forEach(function(o,i){markers[o.id].setIcon(pinIcon(o,i,o.id===c.id));markers[o.id].setZIndexOffset(o.id===c.id?1000:0);});
 map.panTo([c.lat,c.lng]);
 Array.prototype.forEach.call($("list").querySelectorAll(".row"),function(r){r.classList.toggle("row-sel",r.querySelector(".row-main").dataset.id===c.id);});
}
function visible(c){return active[catOf(c)]&&(!rooftopOnly||hasTag(c,"rooftop"))&&(!airbnbOnly||hasTag(c,"airbnb"))&&(!query||(c.name+" "+c.categoryLabel+" "+(c.note||"")+" "+(c.address||"")+" "+(c.tags||[]).join(" ")+" "+((c.hotel&&(c.hotel.segment+" "+c.hotel.address))||"")).toLowerCase().indexOf(query)>=0)}
function price(c){if(c.kind!=="hotel"||!c.hotel)return"";return c.hotel.unavailable?"Unavailable":("$"+c.hotel.total.toFixed(2))}
function renderToggles(){$("toggles").innerHTML=Object.keys(CATS).map(function(k){return '<button data-cat="'+k+'" class="'+(active[k]?"":"off")+'" style="--c:'+CATS[k][1]+'">'+CATS[k][0]+"</button>"}).join("")+
 '<button data-rooftop="1" aria-pressed="'+(rooftopOnly?"true":"false")+'" class="'+(rooftopOnly?"roof-on":"off")+'" style="--c:#e11d48">Rooftop · '+cards.filter(function(c){return hasTag(c,"rooftop")}).length+"</button>"+
 '<button data-airbnb="1" aria-pressed="'+(airbnbOnly?"true":"false")+'" class="'+(airbnbOnly?"roof-on":"off")+'" style="--c:#ff385c">Airbnb · '+cards.filter(function(c){return hasTag(c,"airbnb")}).length+"</button>";
 Array.prototype.forEach.call($("toggles").children,function(b){b.onclick=function(){
 var allOn=Object.keys(CATS).every(function(k){return active[k]})&&!rooftopOnly&&!airbnbOnly;
 if(b.dataset.rooftop){rooftopOnly=!rooftopOnly;if(rooftopOnly){active.food=1;airbnbOnly=0;}}
 else if(b.dataset.airbnb){airbnbOnly=!airbnbOnly;if(airbnbOnly){active.stay=1;rooftopOnly=0;}}
 else if(allOn){Object.keys(CATS).forEach(function(k){active[k]=k===b.dataset.cat?1:0});}
 else active[b.dataset.cat]=!active[b.dataset.cat];
 renderAll()}});}
function renderList(){
 cards.forEach(function(c){var m=markers[c.id];if(visible(c)){if(!map.hasLayer(m))m.addTo(map)}else if(map.hasLayer(m))map.removeLayer(m)});
 var html="";
 Object.keys(CATS).forEach(function(k){
  var rows=cards.map(function(c,i){return{c:c,i:i}}).filter(function(x){return catOf(x.c)===k&&visible(x.c)});
  if(!rows.length)return; html+='<section class="group"><h2 style="color:'+CATS[k][1]+'">'+CATS[k][0]+" · "+rows.length+"</h2>";
  rows.forEach(function(x){var c=x.c;html+='<div class="row"><button class="row-main" data-id="'+c.id+'"><span class="num" style="--c:'+CATS[k][1]+'">'+(x.i+1)+'</span><span class="grow"><strong>'+esc(c.name)+"</strong>"+tagHtml(c)+"<small>"+esc(c.categoryLabel)+(isFav(c.id)?" · ♥ #"+favRank(c.id)+" · seen":isRev(c.id)?" · reviewed · seen":extraRank(c.id)?" · ranked · seen":"")+'</small></span>'+(price(c)?'<span class="price">'+price(c)+(c.hotel&&c.hotel.segment?'<small>'+esc(c.hotel.segment)+"</small>":"")+"</span>":"")+(isFav(c.id)?'<span class="fav">♥</span>':"")+"</button>"+reelLinks(c)+"</div>"});
  html+="</section>";
 });
 $("list").innerHTML=html||"<p>No matches.</p>";
 Array.prototype.forEach.call($("list").querySelectorAll(".row-main"),function(b){b.onclick=function(){
 var c=byId(b.dataset.id);
 if(selectedId===c.id)showDetail(c);else highlightPin(c);
}});
 $("reviewCount").textContent="· "+leftCount()+" to review";
 var sum=$("reviewSummary");if(sum)sum.textContent=reviewSummaryText();
}
function byId(id){return cards.filter(function(c){return c.id===id})[0]}
function reelLinks(c){return (c.reels||[]).map(function(r){return '<a class="ig" target="_blank" rel="noopener" href="'+esc(r.url)+'" title="'+esc(r.title||"Instagram reel")+'">◎</a>'}).join(" ")}
function hotelHtml(c){if(c.kind!=="hotel"||!c.hotel)return"";var h=c.hotel;
 return "<p><strong>"+esc(h.address)+"</strong><br>"+esc(h.nightsLabel)+"<br>"+
 (h.unavailable?"Unavailable in Dec 13, 2026 snapshot. Last seen $"+h.lastSeen:"<strong>$"+h.total.toFixed(2)+"</strong> total"+(h.freeCancel?" · free-cancel $"+h.freeCancel.toFixed(2):""))+
 "<br>★ "+h.rating+" ("+h.reviews+" reviews)"+(h.breakfast?" · "+esc(h.breakfast):"")+
 (h.terrace?"<br>"+esc(h.terrace):"")+
 (h.cancelText?"<br>"+esc(h.cancelText):"")+(h.cancelDeadline?"<br>Free cancellation until "+esc(h.cancelDeadline):"")+
 (h.flag?"<br>"+esc(h.flag):"")+"</p><p class='hint'>"+(h.airbnb?"Dec 13, 2026 Airbnb snapshot — USD total incl. fees; prices may change; nothing booked. Approx location — exact address hidden until booking.":"Dec 13, 2026 Expedia snapshot — prices may change; nothing booked.")+"</p>"}
function detailActions(c){
 return '<div class="actions"><button class="pink" data-act="fav">'+(isFav(c.id)?"♥ Favorited":"♡ Favorite")+'</button>'+
 '<button data-act="review">Review this card</button>'+
 '<button class="plain" data-act="rev"'+((isFav(c.id)&&!isRev(c.id))?' disabled title="Favorited places count as seen"':'')+'>'+(isRev(c.id)?"Reviewed ✓ (undo)":isFav(c.id)?"Seen via ♥ #"+favRank(c.id):"Mark reviewed")+"</button>"+
 (c.kind==="hotel"&&c.hotel&&c.hotel.expedia?'<a target="_blank" rel="noopener" href="'+esc(c.hotel.expedia)+'">Reserve on Expedia</a>':"")+
 (c.kind==="hotel"&&c.hotel&&c.hotel.airbnb?'<a target="_blank" rel="noopener" href="'+esc(c.hotel.airbnb)+'">Reserve on Airbnb</a>':"")+
 '<a class="plain" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query='+c.lat+","+c.lng+'">Google Maps</a></div>';
}
function wireActions(root,c,after){
 Array.prototype.forEach.call(root.querySelectorAll("[data-act]"),function(b){b.onclick=function(){
  if(b.dataset.act==="fav")toggleFav(c.id);
  if(b.dataset.act==="review"){openSlider(c.id);return}
  if(b.dataset.act==="rev"){toggleReviewed(c.id);if(after)after();return}
  if(after)after();
 }});
}
function showDetail(c){
 var d=$("detail");d.hidden=false;
 d.innerHTML='<button class="close" aria-label="Close">×</button><div class="cat" style="--c:'+CATS[catOf(c)][1]+'">'+esc(c.categoryLabel)+tagHtml(c)+"</div><h2>"+esc(c.name)+"</h2>"+addrHtml(c)+"<p>"+esc(c.note)+"</p>"+hotelHtml(c)+
 ((c.reels||[]).length?"<p>Reels "+reelLinks(c)+"</p>":"")+detailActions(c)+
 '<label>Quick note<textarea id="detailNote" placeholder="Quick note…">'+esc(state.notes[c.id]||"")+"</textarea></label>";
 d.querySelector(".close").onclick=function(){d.hidden=true};
 d.querySelector("#detailNote").oninput=function(e){state.notes[c.id]=e.target.value;save()};
 wireActions(d,c,function(){showDetail(c);renderList();renderRanking()});
}
function toggleReviewed(id){var i=state.reviewed.indexOf(id);if(i>=0)state.reviewed.splice(i,1);else state.reviewed.push(id);save();renderList();}
/* Slider: seen cards (reviewed, favorited or ranked) never show again.
   Tapping "Review this card" on an already-seen card is an explicit
   one-card look; it does not un-favorite/un-review it or requeue it. */
var queue=[],pos=0,cardMap=null,explicitCard=false;
function unseenQueue(){return cards.filter(function(c){return !isSeen(c.id)})}
function openSlider(startId){
 explicitCard=!!(startId&&isSeen(startId));
 queue=explicitCard?[byId(startId)].filter(Boolean):unseenQueue();
 pos=0; if(startId&&!explicitCard){var i=queue.map(function(c){return c.id}).indexOf(startId);if(i>=0)pos=i;}
 $("directoryView").hidden=true;$("rankingView").hidden=true;$("slider").hidden=false;$("detail").hidden=true;
 window.scrollTo(0,0);renderCard();
}
function closeSlider(){$("slider").hidden=true;$("directoryView").hidden=false;setTimeout(function(){map.invalidateSize()},50);renderAll();}
function renderCard(){
 var box=$("card");
 var sum=$("reviewSummary");if(sum)sum.textContent=reviewSummaryText();
 if(!queue.length){box.innerHTML='<div class="cardbox"><h2>All seen</h2><p>'+esc(reviewSummaryText())+'. Favorited/ranked places count as seen and stay in the directory and ranking. Reset only clears explicit reviewed marks — favorites stay seen until un-favorited.</p><button class="ghost" id="reset2">Reset reviewed cards</button></div>';
  $("counter").textContent="0 left";$("prevBtn").disabled=true;$("nextBtn").disabled=true;
  var r=$("reset2");if(r)r.onclick=resetReviewed;return;}
 if(pos>=queue.length)pos=queue.length-1; if(pos<0)pos=0;
 var c=queue[pos];
 $("counter").textContent=(pos+1)+" of "+queue.length+" left";
 $("prevBtn").disabled=pos===0;$("nextBtn").disabled=pos>=queue.length-1;
 box.innerHTML='<div class="cardbox"><div class="cat" style="--c:'+CATS[catOf(c)][1]+'">'+esc(c.categoryLabel)+tagHtml(c)+"</div><h2>"+esc(c.name)+"</h2>"+addrHtml(c)+"<p>"+esc(c.note)+"</p>"+hotelHtml(c)+
 ((c.reels||[]).length?"<p>Reels "+reelLinks(c)+"</p>":"")+'<div id="cardMap"></div>'+detailActions(c)+
 '<label>Quick note<textarea id="cardNote" placeholder="Quick note…">'+esc(state.notes[c.id]||"")+"</textarea></label></div>";
 if(cardMap){cardMap.remove();cardMap=null}
 cardMap=L.map("cardMap",{scrollWheelZoom:false}).setView([c.lat,c.lng],13);
 L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"© OpenStreetMap"}).addTo(cardMap);
 cards.forEach(function(o){if(o.id!==c.id)L.circleMarker([o.lat,o.lng],{radius:3,color:CATS[catOf(o)][1],weight:1,fillOpacity:.5}).addTo(cardMap)});
 L.marker([c.lat,c.lng],{title:c.name+(c.approx?" · approx location":"")}).addTo(cardMap);
 box.querySelector("#cardNote").oninput=function(e){state.notes[c.id]=e.target.value;save()};
 wireActions(box,c,function(){
   /* Favoriting/ranking (or marking reviewed) during review removes the
      card from the queue; the next unseen card slides into this slot. */
   if(!explicitCard&&isSeen(c.id)){queue=unseenQueue();renderCard();renderList();}
   else renderCard();
 });
}
function resetReviewed(){state.reviewed=[];save();explicitCard=false;queue=unseenQueue();pos=0;renderAll();if(!$("slider").hidden)renderCard();}
function renderRanking(){
 var favs=state.favorites.map(byId).filter(Boolean);
 $("ranking").innerHTML=favs.length?favs.map(function(c,i){return '<div class="rankrow"><strong>#'+(i+1)+'</strong><button class="rank-link grow" data-open="'+c.id+'"><strong>'+esc(c.name)+"</strong><br><small>"+esc(c.categoryLabel)+'</small>'+tagHtml(c)+'</button>'+reelLinks(c)+'<button data-up="'+i+'">↑</button><button data-down="'+i+'">↓</button></div>'}).join(""):"<p>No favorites yet.</p>";
 Array.prototype.forEach.call($("ranking").querySelectorAll("[data-open]"),function(b){b.onclick=function(){showDetail(byId(b.dataset.open))}});
 Array.prototype.forEach.call($("ranking").querySelectorAll("[data-up],[data-down]"),function(b){b.onclick=function(){
  var i=+(b.dataset.up!==undefined?b.dataset.up:b.dataset.down),j=b.dataset.up!==undefined?i-1:i+1;
  if(j<0||j>=state.favorites.length)return;var t=state.favorites[i];state.favorites[i]=state.favorites[j];state.favorites[j]=t;save();renderRanking();}});
}
function renderAll(){renderToggles();renderList();renderRanking();}
$("search").oninput=function(e){query=e.target.value.trim().toLowerCase();renderList()};
$("reviewBtn").onclick=function(){openSlider()};
$("backDir").onclick=closeSlider;
$("prevBtn").onclick=function(){if(pos>0){pos--;renderCard()}};
$("nextBtn").onclick=function(){if(pos<queue.length-1){pos++;renderCard()}};
$("resetReviewed").onclick=resetReviewed;
$("tabDir").onclick=function(){$("tabDir").classList.add("on");$("tabRank").classList.remove("on");$("rankingView").hidden=true;if($("slider").hidden)$("directoryView").hidden=false;setTimeout(function(){map.invalidateSize()},50)};
$("tabRank").onclick=function(){$("tabRank").classList.add("on");$("tabDir").classList.remove("on");$("directoryView").hidden=true;$("slider").hidden=true;$("rankingView").hidden=false;renderRanking()};
renderAll();
window.HoneymoonReview={isSeen:isSeen,isFav:isFav,isRev:isRev,favRank:favRank,seenCount:seenCount,leftCount:leftCount,unseenQueue:unseenQueue,openSlider:openSlider,queue:function(){return queue.slice()},state:function(){return state}};
})();
