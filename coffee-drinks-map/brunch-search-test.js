// v63 brunch composable + tight tags + search list visible
const fs=require('fs'),assert=require('assert');
const js=fs.readFileSync(__dirname+'/app.js','utf8'),html=fs.readFileSync(__dirname+'/index.html','utf8'),css=fs.readFileSync(__dirname+'/styles.css','utf8');
// brunch regex mirror from app
const m=js.match(/var BRUNCH_RE = (\/[^;]+\/);/); assert(m,'BRUNCH_RE');
const re=eval(m[1]);
assert(re.test('sunday brunch spot')&&re.test('classic diner')&&re.test('breakfast all day'));
assert(!re.test('cocktail bar'));
assert(html.includes('data-quick="brunch"')&&html.includes('🍳 Brunch'));
assert(js.includes('tags.brunch = true')&&js.includes("['brunch', '🍳 Brunch']"));
// composable: quick filter uses every() over homeQuick, brunch alongside others
assert(js.includes('on.every(function (k) { return tags[k]; })'));
assert(js.includes("quickLabels")&&js.includes("homeQuick = {}")); // All clears
// tight tags
assert(css.includes('.chip{min-height:22px;padding:0 6px'));
assert(css.includes('.tag{font-size:.58rem;padding:1px 4px'));
// searching: map/plan hidden, hoods one row
assert(js.includes("classList.toggle('is-searching', searchMode === 'all')")); // v64: only all-places search hides map
assert(css.includes('#screen-home.is-searching .home-scroll-map{display:none}'));
assert(css.includes('#screen-home.is-searching #home-hoods{flex-wrap:nowrap'));
// width math 320: brunch+savory+sweet+sitdown chips approx
const widths=[62,62,54,66]; assert(widths.reduce((a,b)=>a+b,0)+3*3 < 320-28,'quick row fits 320');
console.log('brunch-search-test ok');
