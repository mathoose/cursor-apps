const fs=require('fs'),assert=require('assert');
const app=fs.readFileSync(__dirname+'/app.js','utf8'),html=fs.readFileSync(__dirname+'/index.html','utf8'),css=fs.readFileSync(__dirname+'/styles.css','utf8');
assert(html.includes('id="find-share"')&&html.includes('Copy one link')&&html.includes('Copy text blurb'));
assert(app.includes("data-share-key")&&app.includes('shareBlurb')&&app.includes('navigator.share'));
assert(app.includes('Shared with you')&&app.includes('All options')&&app.includes('parseSharedLink()'));
assert(app.includes("'?share=' + keys.map(encodeURIComponent)"));
assert(css.includes('.find-tick')&&css.includes('grid-template-columns:repeat(3,1fr)'));
assert(html.includes('v=69'));
console.log('planner-share-test pass');
