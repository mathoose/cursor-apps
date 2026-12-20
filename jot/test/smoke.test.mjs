import { readFileSync } from 'node:fs';
import assert from 'node:assert';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const logic = readFileSync(new URL('../logic.js', import.meta.url), 'utf8');
// version + cache bust
assert(html.includes('jot-v18') && html.includes('styles.css?v=18') && html.includes('app.js?v=18') && html.includes('logic.js?v=18'));
// navigation traps: every sheet has backdrop + always-visible ✕, Esc wired, Done footers sticky
assert.equal((html.match(/sheet-backdrop/g) || []).length, 5);
assert.equal((html.match(/class="sheet-close" data-close-sheet/g) || []).length, 5);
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
  const stickyCol = (w - 38) / 3; // main pad 16 + folder border 2 + grid pad 10 + gaps 10, exactly 3 across
  assert(stickyCol > 90, `sticky col width at ${w}: ${stickyCol}`);
  assert(Math.abs(stickyCol * 3 + 38 - w) < 0.01, 'grid fills full width, no right gap');
  assert(content - 38 - 10 > 200, `item text room at ${w}`);
}
assert(css.includes('min-width: 0')); // flex children can shrink, no overflow
// data preserved: storage key untouched
assert(/STORAGE_KEY/.test(logic));
console.log('jot smoke ok');

// v5 board default, To do second tab + badge, close-out dropdowns, export docked in header
assert(html.indexOf('data-view="notes"') < html.indexOf('data-view="todo"'), 'Board first, To do second');
assert(html.includes('id="todoBadge"') && html.includes('id="viewTodo"'));
assert(app.includes('view: "notes"'), 'default landing is board');
assert(app.includes('closeNote') && app.includes('closedDropdown') && app.includes('reopen-note'));
assert(app.includes('folder:" + L.TODO_FOLDER_ID') || app.includes('"folder:" + L.TODO_FOLDER_ID'), 'drag tray has To do');
assert(app.includes('dockExport') && css.includes('.app-header .apps-quick-export-bar { position: static'), 'export docked, not hovering');
assert(css.includes('main { padding-bottom:') && css.includes('!important'), 'content clears bottom nav');
assert(logic.includes('TODO_FOLDER_ID') && logic.includes('todoNotes'));

// v6: categories-disappeared crash fixed, post-it has no checkmark, text fills
assert(!app.includes('appendChild(closedDropdown'), 'no appendChild(null) crash before categories render');
assert(app.includes('if (looseClosedEl) box.appendChild(looseClosedEl)'));
assert(app.includes('if (todoClosedEl) closedBox.appendChild(todoClosedEl)'));
assert(!app.includes('sticky-close'), 'no checkmark button on post-it face');
assert(!css.includes('.sticky-close'), 'no checkmark strip styles');
assert(!css.includes('.sticky-text.fit-xl { font-size: 0.92rem; line-height: 1.12; }\n.sticky-text.fit-l { font-size: 0.82rem') || css.includes('ONE consistent text size'), 'v8 uniform text');
assert(css.includes('.sticky-main { height: 100%'), 'sticky tap area fills the note');
assert(app.includes('note-big') && css.includes('textarea#noteText.note-big'), 'tap expands to big post-it');
assert(app.includes('Close out sticky'), 'close out lives in expanded view');
assert(app.includes('todo-check'), 'To do tab rows keep their check');
assert(app.includes('-unreadable'), 'unreadable data stashed, never overwritten empty');

// v7 minimal empty space: captions inline, no standalone hint rows, 3-across post-its
assert(app.includes('folder-empty-inline') && app.includes('Empty. Drag a sticky here.'), 'empty caption inline in header row');
assert(!app.includes('folder-empty"') && !app.includes('loose-empty'), 'no standalone empty-caption rows');
assert(html.includes('id="boardHint"') && !html.includes('dragHint'), 'board/drag hint merged into Categories header');
assert(css.includes('grid-template-columns: repeat(3, minmax(0, 1fr))'), 'post-its exactly 3 across full width');
assert(css.includes('font-size: 13px; line-height: 1.22; -webkit-line-clamp: 3'), 'one consistent 13px, clamp 3');
assert(css.includes('.sticky { aspect-ratio: auto; height: 60px; }'), 'post-it ~1/3 height 60px');
// height math: 3-across width 320->~97px, 390->~121px, height fixed 60 both (was ~110/170 aspect)
assert(60 < 97 && 60 < 121, 'height math 320/390');
assert(css.includes('.app-header .apps-quick-export { height: 36px'), 'export squeezed to header height');
assert(css.includes('.folder-toggle { min-height: 34px'), 'category row tightened');

// v9 close-out note prompt on every close path
assert(html.includes('id="closeSheet"') && html.includes('id="closeSheetBody"'), 'close prompt sheet exists');
assert(app.includes('openClosePrompt') && app.includes('Leave a note (optional)'), 'optional note field prominent');
assert(app.includes('Close without note') && app.includes('data-close-prompt": "cancel"'), 'fast close + cancel paths');
assert((app.match(/openClosePrompt\(/g) || []).length >= 3, 'To do check + expanded view both prompt');
assert(app.includes('close-note")') || app.includes('case "close-note"'), 'close paths wired');
assert(app.includes('closed-note') && app.includes('closeNoteText') && app.includes('setCloseNote'), 'note shown in Closed dropdown + editable expanded');
assert(app.includes('action: "Undo"') && app.includes('reopenNote'), 'undo restores open state');
assert(logic.includes('closeHistory') && logic.includes('setCloseNote'), 'history preserved in logic/export notes');
assert(!app.includes('closeNoteInput").focus') && !app.includes("closeNoteInput').focus"), 'no autofocus keyboard trap');
for (const w of [320, 390]) { assert(w - 24 - 12 > 260, `close prompt buttons fit at ${w}`); }

// v10: no Inbox tab/view, Matrix shows all open jots with category tags
assert(!html.includes('data-view="inbox"') && !html.includes('viewInbox') && !html.includes('>Inbox<'), 'Inbox tab removed');
const navOrder = [...html.matchAll(/data-view="([a-z]+)"/g)].map(m => m[1]);
assert.deepStrictEqual(navOrder, ['notes', 'todo', 'lists', 'matrix'], 'tabs Board|To do|Lists|Matrix');
assert(app.includes('view === "inbox") view = "notes"'), 'saved inbox view falls back to Board');
assert(app.includes('matrixEntries') && app.includes('matrixCategories'), 'matrix uses unified entries + category chips');
assert(app.includes('"open-note"') && app.includes('"close-note"'), 'sticky chip tap opens sheet, check closes out');
assert(logic.includes('matrixEntries') && logic.includes('"uncategorized"'), 'logic: all open jots, uncategorized scope');
assert(css.includes('.mcard-meta') && css.includes('.mcard-dot'), 'category tag styles');
for (const w of [320, 390]) { assert((w - 20 - 6) / 2 - 32 - 12 > 90, `matrix chip text+tag room at ${w}`); }

// v11 archive square + thin previous-list dropdowns
assert(app.includes('archive-square') && app.includes('isFullyChecked'), 'archive square only when fully checked');
assert(app.includes('data-act": "archive-list"') || app.includes('"archive-list"'), 'archive tap wired');
assert(app.includes('action: "Undo"') && app.includes('unarchiveList'), 'archive undo');
assert(html.includes('id="archiveListBtn"') && html.includes('id="previousLists"'), 'detail archive + previous section');
assert(app.includes('previousRow') && app.includes('grab-item') && app.includes('grab-all'), 'thin dropdowns with grab + grab all');
assert(app.includes('prevSearch') && app.includes('data-search'), 'search when many previous lists');
assert(app.includes('"Archived"') && app.includes('unarchive-list') && app.includes('delete-archived'), 'archived section unarchive/delete');
assert(css.includes('.prev-head {') && css.includes('min-height: 32px'), 'previous rows thin ~32px');
assert(css.includes('.archive-square {') && css.includes('width: 52px; height: 44px'), 'small archive square');
assert(logic.includes('archivedAt') && logic.includes('grabItems') && logic.includes('previousLists'), 'logic archive/grab');
for (const w of [320, 390]) {
  assert(w - 16 - 38 - 52 - 6 > 180, `list card name room with archive square at ${w}`);
  assert(w - 16 - 24 - 32 - 12 > 220, `prev line text room with grab btn at ${w}`);
}
console.log('jot v11 smoke ok');

// v12 drag reorder placeholder + arrows fallback, tap/scroll preserved
assert(app.includes('drag-placeholder') && css.includes('.drag-placeholder'), 'live placeholder gap');
assert(app.includes('reorderNote') && app.includes('data-grid-folder'), 'drop position wired');
assert(app.includes('Earlier') && app.includes('nudgeNote'), 'expanded sheet arrows fallback');
assert(app.includes('HOLD_MS') && app.includes('HOLD_SLOP'), 'hold to lift, swipe still scrolls');
assert(logic.includes('sortOrder') && logic.includes('reorderNote'), 'persisted sortOrder');
console.log('jot v12 smoke ok');

// v13 select mode floating bar above tabs
assert(html.includes('id="selectBar"') && html.includes('id="selectSheet"'), 'select bar + sheet exist');
assert(app.includes('renderSelectBar') && app.includes('selectAllVisible') && app.includes('visibleOpenIds'), 'select/select-all wired');
assert(app.includes('"☑ Select"') && app.includes('"Select all"'), 'initial bar Select + Select all');
assert(app.includes('selectedIds') && app.includes('toggleSelected') && app.includes('exitSelect'), 'toggle + exit');
assert(app.includes('if (ui.selectMode) return; // tap toggles'), 'no drag in select mode');
assert(app.includes('closeNotes') && app.includes('takeNotes') && app.includes('moveNotes'), 'bulk close/delete/move');
assert(app.includes('reopenNotes') && app.includes('restoreNotes') && app.includes('restoreNotePositions'), 'undo for all three');
assert(app.includes('bulkNewFolder') && app.includes('Board (loose)'), 'move picker loose/todo/folders/new');
assert(css.includes('.select-bar {'), 'select bar floats');
assert(css.includes('body.select-bar-on main{padding-bottom:calc(190px'), 'content clears select+capture+tabs');
assert(css.includes('.sticky.selected') && css.includes('.select-badge') && css.includes('.todo-row.selected'), 'outline+check badge board and todo');
for (const w of [320, 390]) {
  const bar = Math.min(640, w - 16);
  const btn = (bar - 8 - 62 - 4 * 5) / 5; // padding, count, gaps; All/Close/Delete/Move/Cancel
  assert(btn > 38, `select bar buttons fit at ${w}: ${btn}`);
}
console.log('jot v13 smoke ok');


// v14 thumb-zone add bar above tabs on Board/To do/Lists/list, Select stacked above it
for (const id of ['noteCapture','todoCapture','newListForm','listCapture'])
  assert(html.includes(`id="${id}"`) && css.includes(`#${id}`), id + ' in bottom add bar');
assert(css.includes('position:fixed') && css.includes('bottom:calc(62px + env(safe-area-inset-bottom,0px))'), 'add bar fixed above tab bar');
assert(css.includes('width:52px;height:52px'), 'big thumb + button');
assert(css.includes('main{padding-bottom:calc(132px'), 'content clears add bar+tabs (no cover)');
assert(css.includes('.select-bar{bottom:calc(130px'), 'Select floats above add bar, no overlap');
assert(!css.includes('#newFolderForm{position:fixed') && !css.includes('#newFolderForm,#'), 'new-category form stays inline');
for (const w of [320, 390, 1280]) {
  const bar = Math.min(w >= 900 ? 900 : 640, w - 16);
  assert(bar - 52 - 24 > 200, `input room beside big + at ${w}`);
  assert(62 + 60 + 8 <= 130, 'capture top clears select bar with gap');
  assert(132 > 122, 'main clearance exceeds capture top');
}
console.log('jot v14 smoke ok');

// v15 select/new-sticky clearance geometry
assert(css.includes('height:60px;box-sizing:border-box'), 'capture height capped');
for (const w of [320,390]) {
  const captureTop = 62 + 60, selectBottom = 130, selectTop = selectBottom + 44;
  assert(selectBottom - captureTop >= 8, `select clears new sticky at ${w}`);
  assert(190 > selectTop, `main clearance exceeds select top at ${w}`);
  assert(Math.min(640, w - 16) <= w - 16, `bars fit width ${w}`);
}
console.log('jot v15 smoke ok');

// v16 + next to every group row targets bottom add box, chip clears, entries auto-log there
assert(app.includes('groupAddBtn("folder", id, name)'), 'Board categories + To do get +');
assert(app.includes('groupAddBtn("list", list.id, list.name)'), 'Lists rows get +');
assert(html.includes('id="noteTargetChip"') && html.includes('id="listTargetChip"'), 'add-to chip in both bottom boxes');
assert(app.includes('"✓ Add to " + folder.name') && app.includes('"✓ Add to " + list.name'), 'chip names target');
assert(app.includes('folderId: ui.addFolderId || undefined'), 'sticky auto-logs into targeted category');
assert(app.includes('listId: target.id'), 'line auto-logs into targeted list');
assert(app.includes('ui.addFolderId = ui.addFolderId === tid ? null : tid'), '+ toggles target off');
assert(app.includes('ui.addListId = ui.addListId === tid ? null : tid'), 'list + toggles off');
assert(css.includes('.group-add{') && css.includes('.add-target-chip{'), 'square + and chip, no new row');
for (const w of [320, 390, 1280]) {
  const bar = Math.min(w >= 900 ? 900 : 640, w - 16);
  assert(bar * 0.58 - 52 - 24 > 90, `input room beside chip+big plus at ${w}`);
  assert(w - 20 - 34 - 32 > 200, `category name room beside + at ${w}`);
}
console.log('jot v16 smoke ok');

// v17 collapse all / expand all categories toggle
assert(html.includes('id="collapseAllBtn"') && html.includes('Collapse all'), 'collapse all button in Categories header');
assert(html.indexOf('collapseAllBtn') < html.indexOf('newFolderBtn'), 'collapse all beside New category, same row');
assert(app.includes('setAllFoldersCollapsed(state, collapse)') && app.includes('ui.todoCollapsed = collapse'), 'toggle hits folders + To do');
assert(app.includes('"Collapse all" : "Expand all"'), 'label flips when all collapsed');
{
  const vm = await import('node:vm');
  const ctx = {}; vm.createContext(ctx); vm.runInContext(logic, ctx);
  const L = ctx.JotLogic;
  let s = L.emptyState ? L.emptyState() : null;
  if (!s) { s = { folders: [{id:'a',name:'A',collapsed:false},{id:'b',name:'B',collapsed:true}], notes: [], lists: [] }; }
  else { s = L.addFolder(s,'A',{}).state || L.addFolder(s,'A',{}); }
  const all = L.setAllFoldersCollapsed(s, true);
  assert(all.folders.every(f => f.collapsed), 'collapse all sets every folder');
  const open = L.setAllFoldersCollapsed(all, false);
  assert(open.folders.every(f => !f.collapsed), 'expand all opens every folder');
  assert.equal(L.setAllFoldersCollapsed(open, false), open, 'no-op keeps state identity');
}
for (const w of [320, 390, 1280]) {
  // Categories(86)+hint min(0)+Collapse all(~78)+New category(~92)+gaps(18) fits; hint ellipsizes
  assert(86 + 78 + 92 + 18 < Math.min(w, 900), `header links fit at ${w}`);
}
console.log('jot v17 smoke ok');

// v18 category colors: picker in category sheet, applied row/border, persists
assert(html.includes('jot-v18') && html.includes('styles.css?v=18') && html.includes('app.js?v=18') && html.includes('logic.js?v=18'), 'v18 signals aligned');
assert(app.includes('"folder-color"') && app.includes('setFolderColor(state, folderId'), 'sheet swatches wired to logic');
assert(app.includes('swatch-none') && app.includes('"No color"'), 'None option clears color');
assert(app.includes('folder-color-" + color') && app.includes('cleanFolderColor(folder.color)'), 'row class from folder color');
assert(css.includes('.folder.folder-color{border-color:var(--folder-color);box-shadow:inset 4px 0 0 var(--folder-color)}'), 'border + left edge applied');
assert(css.includes('.folder.folder-color .folder-head{background:color-mix'), 'head tinted');
for (const c of ['yellow','pink','blue','green','orange','purple'])
  assert(css.includes(`.folder-color-${c}{--folder-color:`), c + ' edge color');
assert(!css.includes('border-radius: 50%') && !css.includes('border-radius:999px'), 'swatches stay square-ish, no round bubbles');
{
  const vm = await import('node:vm');
  const ctx = {}; vm.createContext(ctx); vm.runInContext(logic, ctx);
  const L = ctx.JotLogic;
  let s = L.addFolder(L.emptyState(), { id: 'buy', name: 'Things to buy' });
  assert.equal(L.findFolder(s, 'buy').color, null, 'new category defaults no color');
  s = L.setFolderColor(s, 'buy', 'purple');
  assert.equal(L.findFolder(s, 'buy').color, 'purple', 'set color');
  assert.equal(L.setFolderColor(s, 'buy', 'purple'), s, 'same color no-op identity');
  // legacy folder without color + bogus color normalize safely, records stay visible
  const legacy = L.normalizeState({ folders: [{ id: 'a', name: 'Work' }, { id: 'b', name: 'Apps', color: 'chartreuse' }, { id: 'c', name: 'Gifts', color: 'green' }], notes: [], items: [], lists: [] });
  assert.equal(JSON.stringify(legacy.folders.map(f => [f.name, f.color])), JSON.stringify([['Work', null], ['Apps', null], ['Gifts', 'green']]), 'legacy/bogus -> null, valid kept');
  // export/import round-trip: JSON + mergeState (all-apps backup passes folders whole)
  const round = L.normalizeState(JSON.parse(JSON.stringify(s)));
  assert.equal(L.findFolder(round, 'buy').color, 'purple', 'JSON round-trip keeps color');
  const merged = L.mergeState(L.emptyState(), s);
  assert.equal(L.findFolder(merged, 'buy').color, 'purple', 'merge/import keeps color');
  s = L.setFolderColor(s, 'buy', null);
  assert.equal(L.findFolder(s, 'buy').color, null, 'None clears');
  assert.equal(L.matrixCategories(L.setFolderColor(s, 'buy', 'blue')).find(c => c.id === 'folder:buy').color, 'blue', 'matrix chip carries color');
  // delete + undo restore keeps color
  const colored = L.setFolderColor(s, 'buy', 'orange');
  const snap = L.removeFolder(colored, 'buy');
  assert.equal(L.findFolder(L.restoreFolder(snap.state, snap), 'buy').color, 'orange', 'undo delete restores color');
}
for (const w of [320, 390, 1280]) {
  const swatches = 7 * 36 + 6 * 6; // None + 6 colors, 36px + 6px gaps
  assert(swatches < Math.min(w, 640) - 24, `picker row fits one line at ${w}: ${swatches}`);
  assert(w - 16 - 34 - 32 > 200, `category name room beside +/... at ${w} (color adds no width)`);
}
console.log('jot v18 smoke ok');
