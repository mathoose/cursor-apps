const fs=require('fs'),assert=require('assert');
const css=fs.readFileSync(__dirname+'/styles.css','utf8');
const html=fs.readFileSync(__dirname+'/index.html','utf8');
assert(/\.key-chips \{[^}]*gap: 4px/.test(css),'key chips gap tight');
assert(/\.key-chip \{[^}]*gap: 3px;[^}]*min-height: 24px;[^}]*padding: 0 6px 0 5px;[^}]*border-radius: 6px;[^}]*font-size: 0\.75rem/.test(css),'key chip squeezed');
assert(/\.key-chip \.stamp-icon \{\s*width: 13px;\s*height: 13px;/.test(css),'key glyph smaller');
assert(!/\.key-chip \{[^}]*999px/.test(css),'no round bubble key');
assert(html.includes('styles.css?v=5'),'cache bust');
console.log('key-tight-test ok');
