(function(){'use strict';
var KEY='philly-buffets-v2',OLD='philly-buffets-v1';
var DAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],MON=[1,2,3,4,5,6,0],CAT={indian:'🍛 Indian',sushi:'🍣 AYCE sushi'};
var data={places:[],checked:''},state={view:'week',cat:'',q:'',now:false,leads:true,day:null,idx:0};
var store={favs:[],notes:{},reviewed:[],ranks:[]},mapObj=null,mini=null,openId=null;
function $(i){return document.getElementById(i)}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function load(){try{var p=JSON.parse(localStorage.getItem(KEY)||'null');if(p)store={favs:p.favs||[],notes:p.notes||{},reviewed:p.reviewed||[],ranks:p.ranks||[]};else{var o=JSON.parse(localStorage.getItem(OLD)||'null');if(o&&o.favs){store.favs=o.favs;store.ranks=o.favs.slice()}}}catch(e){}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(store))}catch(e){}}
function isFav(id){return store.favs.indexOf(id)>=0}
function toggleFav(id){var i=store.favs.indexOf(id);if(i<0){store.favs.push(id);if(store.ranks.indexOf(id)<0)store.ranks.push(id)}else{store.favs.splice(i,1);store.ranks=store.ranks.filter(function(x){return x!==id})}save()}
function ny(){var p=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',hour:'2-digit',minute:'2-digit',hour12:false}).formatToParts(new Date()),o={};p.forEach(function(x){o[x.type]=x.value});return{day:DAYS.indexOf(o.weekday),min:(+o.hour%24)*60+(+o.minute)}}
function tm(t){if(!t)return null;var a=t.split(':');return +a[0]*60+(+a[1])}
function fm(m){if(m==null)return'?';if(m>=1440)return'midnight';var h=Math.floor(m/60),mm=m%60;return(h%12||12)+(mm?':'+(mm<10?'0':'')+mm:'')+(h>=12?'pm':'am')}
function money(n){return n==null?'?':'$'+(n%1?n.toFixed(2):n)}
function slotsDay(p,d){return(p.slots||[]).filter(function(s){return s.days.indexOf(d)>=0})}
function running(p,d,m){return slotsDay(p,d).some(function(s){return s.start&&m>=tm(s.start)&&m<tm(s.end)})}
function cheapest(p){var ps=(p.slots||[]).map(function(s){return s.price}).filter(function(x){return x!=null});return ps.length?Math.min.apply(null,ps):999}
function priceTxt(p){var ps=(p.slots||[]).map(function(s){return s.price}).filter(function(x){return x!=null});if(!ps.length)return p.priceText||'price ?';var lo=Math.min.apply(null,ps),hi=Math.max.apply(null,ps);return lo===hi?money(lo):money(lo)+'–'+money(hi)}
function isLead(p){return p.status&&p.status!=='verified'}
function filtered(){var n=ny();return data.places.filter(function(p){if(state.cat&&p.category!==state.cat)return false;if(!state.leads&&isLead(p))return false;if(state.q&&(p.name+' '+p.neighborhood+' '+p.address).toLowerCase().indexOf(state.q)<0)return false;if(state.now&&!running(p,n.day,n.min))return false;return true})}
function statusBadge(p){var n=ny(),d=state.day==null?n.day:state.day;if(isLead(p))return'<span class="badge warn">⚠ '+(p.status==='outside'?'just outside Philly':'unverified lead')+'</span>';if(running(p,n.day,n.min))return'<span class="badge now">● running now</span>';var ss=slotsDay(p,d);if(ss.length)return'<span class="badge on">'+DAYS[d]+' '+ss.map(function(s){return s.start?fm(tm(s.start))+'–'+fm(tm(s.end)):'time ?'}).join(' · ')+'</span>';return'<span class="badge">not '+DAYS[d]+'</span>'}
function slotChips(p){if(!p.slots||!p.slots.length)return'<div class="slot">⚠ '+esc(p.leadNote||'days / price not confirmed')+'</div>';return p.slots.map(function(s){var unv=!(s.verified&&s.hoursVerified)||!s.start;return'<div class="slot"><b>'+esc(s.days.map(function(d){return DAYS[d]}).join(' '))+'</b><span>'+(s.start?fm(tm(s.start))+'–'+fm(tm(s.end)):'time ?')+'</span><span class="price">'+esc(s.priceNote||money(s.price))+'</span>'+(unv?'<span class="unv">⚠</span>':'')+'</div>'}).join('')}
function sliderList(){return filtered().filter(function(p){return store.reviewed.indexOf(p.id)<0})}
function hero(){var n=ny(),list=filtered(),run=list.filter(function(p){return running(p,n.day,n.min)});var cheap=list.filter(function(p){return cheapest(p)<999}).sort(function(a,b){return cheapest(a)-cheapest(b)})[0];var ind=data.places.filter(function(p){return p.category==='indian'&&!isLead(p)}).length;var leads=data.places.filter(isLead).length;$('hero').innerHTML='<div><b>'+run.length+'</b><span>running now</span></div><div><b>'+(cheap?money(cheapest(cheap)):'—')+'</b><span>cheapest</span></div><div><b>'+ind+' + '+leads+'</b><span>Indian verified* + leads</span></div>';$('cards-count').textContent='('+sliderList().length+')'}
function renderDayChips(){var n=ny(),sel=state.day==null?n.day:state.day;$('day-chips').innerHTML=MON.map(function(d){return'<button class="day-chip'+(d===sel?' on':'')+(d===n.day?' today':'')+'" data-day="'+d+'">'+DAYS[d]+'</button>'}).join('')}
function renderWeek(){var n=ny(),list=filtered().sort(function(a,b){return(isLead(a)?1:0)-(isLead(b)?1:0)||cheapest(a)-cheapest(b)});
$('summary').textContent=list.length+' places · tap name for card · ⚠ = unconfirmed';
var head='<tr><th>Place</th>'+MON.map(function(d){return'<th class="'+(d===n.day?'today':'')+'">'+DAYS[d]+'</th>'}).join('')+'</tr>';
var rows=list.map(function(p){var tds=MON.map(function(d){var ss=slotsDay(p,d);if(!ss.length)return'<td class="off'+(d===n.day?' today-col':'')+'">'+(isLead(p)?'⚠':'—')+'</td>';var now=d===n.day&&running(p,d,n.min);return'<td class="'+(now?'cell-now':'cell-on')+(d===n.day?' today-col':'')+'">'+ss.map(function(s){return'<span class="ct">'+(s.start?fm(tm(s.start)).replace(/am|pm/,'')+'–'+fm(tm(s.end)).replace(/am|pm/,''):'time ?')+'</span><span class="cp">$'+(s.price==null?'?':Math.round(s.price))+'</span>'+((!(s.verified&&s.hoursVerified)||!s.start)?'<span class="cu">⚠</span>':'')}).join('<hr>')+'</td>'}).join('');
return'<tr class="'+(isLead(p)?'lead-row':'')+'"><td><button class="wk-name" data-open="'+p.id+'">'+(isFav(p.id)?'★ ':'')+esc(p.name)+'</button><div class="sub2">'+CAT[p.category]+' · '+esc(p.neighborhood)+(isLead(p)?' · ⚠ lead':'')+'</div></td>'+tds+'</tr>'}).join('');
$('view-week').innerHTML='<div class="week-wrap"><table class="week"><thead>'+head+'</thead><tbody>'+rows+'</tbody></table></div><p class="legend">Per person, before tax/tip. Leads are rows too — ⚠ until confirmed on the restaurant’s own site.</p>'}
function renderCards(){var list=sliderList();if(state.idx>=list.length)state.idx=Math.max(0,list.length-1);
$('slider-bar').hidden=state.view!=='cards'||!list.length;
if(!list.length){$('view-cards').innerHTML='<div class="empty">🎉 All reviewed for this filter.<br><button class="btn" id="reset-reviewed">Show reviewed again</button></div>';var r=$('reset-reviewed');if(r)r.onclick=function(){store.reviewed=[];save();render()};return}
var p=list[state.idx];$('slider-pos').textContent=(state.idx+1)+' / '+list.length;
$('view-cards').innerHTML='<article class="big-card" id="big-card"><div class="bc-top"><div><h2>'+esc(p.name)+'</h2><div class="sub2">'+CAT[p.category]+' · '+esc(p.neighborhood)+'</div></div><button class="fav big" data-fav="'+p.id+'" aria-label="Favorite">'+(isFav(p.id)?'★':'☆')+'</button></div>'
+'<div class="badges"><span class="badge price">'+esc(priceTxt(p))+'</span>'+statusBadge(p)+'</div>'
+'<div class="mini-map" id="mini-map"></div>'+slotChips(p)
+(p.shortNote?'<p class="short-note">'+esc(p.shortNote)+'</p>':'')
+'<input class="note" id="quick-note" placeholder="Quick note…" value="'+esc(store.notes[p.id]||'')+'"/>'
+'<div class="actions"><button class="btn" data-open="'+p.id+'">Details & sources</button>'
+(p.website?'<a class="btn" target="_blank" rel="noopener" href="'+esc(p.website)+'">Website</a>':'')
+(p.phone?'<a class="btn" href="tel:'+esc(p.phone.replace(/[^0-9+]/g,''))+'">Call</a>':'')
+'<a class="btn" target="_blank" rel="noopener" href="https://maps.apple.com/?q='+encodeURIComponent(p.address)+'">Maps</a></div></article>';
var note=$('quick-note');note.oninput=function(){store.notes[p.id]=note.value;save()};initMini(p);bindSwipe()}
function initMini(p){if(mini){mini.remove();mini=null}if(!window.L||p.lat==null)return;mini=L.map('mini-map',{scrollWheelZoom:false}).setView([p.lat,p.lng],13);L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap'}).addTo(mini);data.places.forEach(function(o){if(o.id!==p.id&&o.lat!=null)L.circleMarker([o.lat,o.lng],{radius:4,color:'#999',fillOpacity:.35,weight:1}).addTo(mini)});L.circleMarker([p.lat,p.lng],{radius:11,color:'#fff',weight:3,fillColor:p.category==='indian'?'#e07b24':'#d64570',fillOpacity:1}).addTo(mini);setTimeout(function(){if(mini)mini.invalidateSize()},50)}
function bindSwipe(){var el=$('big-card');if(!el)return;var x0=null;el.addEventListener('touchstart',function(e){if(e.target.closest('.mini-map,input,button,a')){x0=null;return}x0=e.touches[0].clientX},{passive:true});el.addEventListener('touchend',function(e){if(x0==null)return;var dx=e.changedTouches[0].clientX-x0;x0=null;if(dx<-50)next();else if(dx>50)prev()},{passive:true})}
function next(){var l=sliderList();if(l.length)state.idx=(state.idx+1)%l.length;renderCards();hero()}
function prev(){var l=sliderList();if(l.length)state.idx=(state.idx-1+l.length)%l.length;renderCards();hero()}
function renderMap(){var list=filtered();$('summary').textContent=list.length+' pins · tap a row';$('map-list').innerHTML=list.map(function(p){return'<button class="row" data-open="'+p.id+'"><span>'+(isFav(p.id)?'★ ':'')+esc(p.name)+'</span><span class="sub2">'+esc(p.neighborhood)+' · '+esc(priceTxt(p))+(isLead(p)?' ⚠':'')+'</span></button>'}).join('');
if(!window.L)return;if(!mapObj){mapObj=L.map('map').setView([39.952,-75.165],12);L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap'}).addTo(mapObj)}
mapObj.eachLayer(function(l){if(l instanceof L.CircleMarker)mapObj.removeLayer(l)});var pts=[];list.forEach(function(p){if(p.lat==null)return;pts.push([p.lat,p.lng]);L.circleMarker([p.lat,p.lng],{radius:isLead(p)?7:9,color:'#fff',weight:2,fillColor:p.category==='indian'?'#e07b24':'#d64570',fillOpacity:isLead(p)?.55:1}).addTo(mapObj).bindPopup('<b>'+esc(p.name)+'</b><br>'+esc(priceTxt(p))+(isLead(p)?' ⚠ lead':''))});
if(pts.length)mapObj.fitBounds(pts,{padding:[30,30]});setTimeout(function(){mapObj.invalidateSize()},50)}
function renderRank(){var favs=store.ranks.filter(isFav).map(function(id){return data.places.find(function(p){return p.id===id})}).filter(Boolean);
$('summary').textContent=favs.length?'Your favorites, ranked':'Star places in Cards to rank them';
$('view-rank').innerHTML=favs.length?favs.map(function(p,i){return'<div class="rank-row"><span class="rank-badge">#'+(i+1)+'</span><button class="row grow" data-open="'+p.id+'"><span>'+esc(p.name)+'</span><span class="sub2">'+esc(priceTxt(p))+' · '+esc(p.neighborhood)+'</span></button><button class="btn small" data-up="'+p.id+'">↑</button><button class="btn small" data-down="'+p.id+'">↓</button></div>'}).join(''):'<div class="empty">No favorites yet.<br><button class="btn" id="go-cards">Browse cards</button></div>';
var g=$('go-cards');if(g)g.onclick=function(){setView('cards')}}
function openDetail(id){var p=data.places.find(function(x){return x.id===id});if(!p)return;openId=id;
var src=(p.sources||[]).map(function(s){return'<li><a target="_blank" rel="noopener" href="'+esc(s.url)+'">'+esc(s.label)+'</a></li>'}).join('');
$('modal-body').innerHTML='<h2>'+esc(p.name)+'</h2><div class="sub2">'+CAT[p.category]+' · '+esc(p.neighborhood)+'</div><div class="badges"><span class="badge price">'+esc(priceTxt(p))+'</span>'+statusBadge(p)+'</div>'+slotChips(p)
+(p.notes?'<p>'+esc(p.notes)+'</p>':'')+(p.hours?'<p><b>Hours</b> '+esc(p.hours)+'</p>':'')+(p.fees?'<p><b>Rules</b> '+esc(p.fees)+'</p>':'')
+((p.deals||[]).map(function(d){return'<p>🎟 <a target="_blank" rel="noopener" href="'+esc(d.url)+'">'+esc(d.text)+'</a></p>'}).join(''))
+'<p>'+esc(p.address)+(p.phone?' · <a href="tel:'+esc(p.phone.replace(/[^0-9+]/g,''))+'">'+esc(p.phone)+'</a>':'')+'</p>'
+'<div class="actions"><button class="btn" data-fav="'+p.id+'">'+(isFav(p.id)?'★ Favorited':'☆ Favorite')+'</button>'
+(p.website?'<a class="btn" target="_blank" rel="noopener" href="'+esc(p.website)+'">Website</a>':'')
+'<a class="btn" target="_blank" rel="noopener" href="https://maps.apple.com/?q='+encodeURIComponent(p.address)+'">Maps</a>'
+(store.reviewed.indexOf(p.id)>=0?'<button class="btn" id="unreview">↩ Back to cards</button>':'')+'</div>'
+(src?'<h3>Sources · checked '+esc(data.checked)+'</h3><ul>'+src+'</ul>':'');
$('modal').hidden=false;document.body.classList.add('locked');
var u=$('unreview');if(u)u.onclick=function(){store.reviewed=store.reviewed.filter(function(x){return x!==p.id});save();closeDetail();render()}}
function closeDetail(){$('modal').hidden=true;document.body.classList.remove('locked');openId=null}
function setView(v){state.view=v;document.querySelectorAll('.view-btn').forEach(function(b){b.classList.toggle('on',b.dataset.view===v)});render()}
function render(){renderDayChips();['week','cards','map','rank'].forEach(function(v){$('view-'+v).hidden=state.view!==v});$('slider-bar').hidden=state.view!=='cards';
if(state.view==='week')renderWeek();else if(state.view==='cards')renderCards();else if(state.view==='map')renderMap();else renderRank();hero();
$('foot').textContent='Checked '+data.checked+' · ⚠ = not confirmed on restaurant’s own site · notes/favorites save on this phone'}
document.addEventListener('click',function(e){var v=e.target.closest('[data-view]');if(v){setView(v.dataset.view);return}
var c=e.target.closest('[data-cat]');if(c){state.cat=c.dataset.cat;state.idx=0;document.querySelectorAll('[data-cat]').forEach(function(b){b.classList.toggle('on',b===c)});render();return}
var d=e.target.closest('[data-day]');if(d){state.day=+d.dataset.day;render();return}
var f=e.target.closest('[data-fav]');if(f){toggleFav(f.dataset.fav);render();if(openId)openDetail(openId);return}
var o=e.target.closest('[data-open]');if(o){openDetail(o.dataset.open);return}
var up=e.target.closest('[data-up]'),dn=e.target.closest('[data-down]');if(up||dn){var id=up?up.dataset.up:dn.dataset.down,i=store.ranks.indexOf(id),j=up?i-1:i+1;if(j>=0&&j<store.ranks.length){var t=store.ranks[i];store.ranks[i]=store.ranks[j];store.ranks[j]=t;save();renderRank()}return}
if(e.target.id==='modal')closeDetail()});
$('modal-close').onclick=closeDetail;
document.addEventListener('keydown',function(e){if(e.key==='Escape')closeDetail();if(state.view==='cards'&&!openId&&e.target.tagName!=='INPUT'){if(e.key==='ArrowRight')next();if(e.key==='ArrowLeft')prev()}});
$('search').oninput=function(e){state.q=e.target.value.trim().toLowerCase();state.idx=0;render()};
$('filter-now').onclick=function(){state.now=!state.now;this.classList.toggle('on',state.now);state.idx=0;render()};
$('filter-leads').onclick=function(){state.leads=!state.leads;this.classList.toggle('on',!state.leads);this.textContent=state.leads?'⚠ Leads':'⚠ Leads off';state.idx=0;render()};
$('next-btn').onclick=next;$('prev-btn').onclick=prev;
$('review-btn').onclick=function(){var l=sliderList(),p=l[state.idx];if(!p)return;store.reviewed.push(p.id);save();if(state.idx>=sliderList().length)state.idx=Math.max(0,sliderList().length-1);render()};
load();
fetch('buffets.json?v=4').then(function(r){if(!r.ok)throw new Error(r.status);return r.json()}).then(function(j){data=j;(j.leads||[]).forEach(function(l,i){data.places.push({id:'lead-'+i,name:l.name,category:l.category,status:'lead',neighborhood:l.neighborhood||'',address:l.address,website:l.url,slots:[],leadNote:l.text,shortNote:l.text,sources:[{label:'Lead source',url:l.url}]})});render()}).catch(function(err){$('load-error').hidden=false;$('load-error').textContent='Could not load buffets.json ('+err.message+')'});
window.__buffetsTest={setView:setView,openDetail:openDetail,closeDetail:closeDetail,next:next,prev:prev,state:state,store:function(){return store},data:function(){return data}};
})();
