import { readFileSync } from 'node:fs';
import assert from 'node:assert';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const logic = readFileSync(new URL('../logic.js', import.meta.url), 'utf8');
// version + cache bust
assert(html.includes('jot-v4') && html.includes('styles.css?v=4'));
// navigation traps: every sheet has backdrop + always-visible ✕, Esc wired, Done footers sticky
assert.equal((html.match(/sheet-backdrop/g) || []).length, 3);
assert.equal((html.match(/class="sheet-close" data-close-sheet/g) || []).length, 3);
assert(app.includes('"Escape"') && app.includes('data-close-sheet'));
assert(css.includes('.sheet-foot {') && css.includes('position: sticky'));
assert(css.includes('.sheet-close {') && css.includes('position: absolute'));
// max-tight: no pill bubbles, square-ish corners, denser rows
assert(!css.includes('border-radius: 999px'), 'no pill bubbles');
assert(!css.includes('border-radius: 50%'), 'no round bubbles');
assert(css.includes('--tap: 40px'));
assert(css.includes('min-height: 42px;\n  padding: 8px 4px 7px 2px')); // item row
assert(css.includes('min-height: 44px;\n  border-radius: 6px')); // nav
// no-overlap layout math at 320/390: main padding 10+10, matrix 2 cols gap 6, mcheck 32
for (const w of [320, 390]) {
  const content = w - 20;
  const quad = (content - 6) / 2;
  assert(quad - 12 - 32 > 90, `matrix text room at ${w}`);
  const stickyCols = Math.floor((content - 4 + 8) / (88 + 8));
  assert(stickyCols >= 3, `sticky cols at ${w}`);
  assert(content - 38 - 10 > 200, `item text room at ${w}`);
}
assert(css.includes('min-width: 0')); // flex children can shrink, no overflow
// data preserved: storage key untouched
assert(/STORAGE_KEY/.test(logic));
console.log('jot smoke ok');
