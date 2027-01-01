// Ideaspace — keyboard shortcuts (#84, decision 008). One table of every shortcut, by screen; the "?" sheet is built
// from it, and tests/unit/shortcuts.test.js checks the board's letter keys against the board's key handler, so the
// sheet can't quietly go out of date. Loaded as a classic script after toolsearch.js.
// Each row: [keys, what it does]. Keys: "+" joins keys pressed together, " / " separates alternatives.
const SHORTCUTS = [
  ['Everywhere', [
    ['Ctrl+K', 'All commands, boards and cards'],
    ['?', 'This list of shortcuts (when you’re not typing)'],
    ['Ctrl+F', 'Find on this board'],
    ['Ctrl+.', 'Focus mode: hide the bars (again to come back)'],
    ['Alt+click', 'Open a card in the side peek (Option+click on a Mac); Esc closes it'],
    ['Esc', 'Close a menu or dialog; stop typing'],
  ]],
  ['Board', [
    ['Ctrl+Z / Ctrl+Y', 'Undo / redo'],
    ['N', 'New note'],
    ['K', 'New link card'],
    ['C', 'New to-do list (checklist)'],
    ['S', 'Draw menu: shapes, text, pen, frames'],
    ['M', 'Templates'],
    ['B', 'Boards: see all your boards'],
    ['I', 'Picture: choose a file or paste a picture link'],
    ['R / D / O', 'Rectangle / diamond / ellipse'],
    ['T', 'Text'],
    ['F', 'Frame (a slide)'],
    ['P', 'Pen on or off'],
    ['V', 'Select (leave the pen or a shape tool)'],
    ['/', 'Add menu at the pointer'],
    ['1 to 9', 'In the Add menu: add that pinned item (while the search is empty)'],
    ['P (in the Add menu)', 'Pin or unpin the item you’re on'],
    ['Enter', 'Type in the selected card'],
    ['Tab', 'Add a connected idea to the selected card'],
    ['Ctrl+B / Ctrl+I', 'Bold / italic, while typing in a note'],
    ['Delete / Backspace', 'Delete what’s selected'],
    ['Ctrl+A', 'Select all'],
    ['Ctrl+D', 'Duplicate'],
    ['Ctrl+G', 'Group the selection'],
    ['Ctrl++ / Ctrl+- / Ctrl+0', 'Zoom in / out / back to 100%'],
    ['Z then E', 'Zoom to fit everything'],
    ['Z then S', 'Zoom to the selected cards'],
    ['Z then R / Z then 1', 'Zoom to 100%'],
    ['Space+drag', 'Move around the board'],
    ['Ctrl+drag', 'Drag a copy of a card'],
    ['Ctrl+click', 'Open a link card’s page'],
    ['Enter / Shift+Enter', 'Next / previous match (in Find)'],
  ]],
  ['Map', [
    ['Tab', 'Add a child idea'],
    ['Enter', 'Add a sibling idea'],
    ['Shift+Tab', 'Select the parent idea'],
    ['F2 / any letter', 'Edit the idea'],
    ['Arrows', 'Select the nearest idea that way'],
    ['Alt+↑ / Alt+↓', 'Move the idea among its siblings'],
    ['Space', 'Fold or unfold a branch'],
    ['Alt+Shift+L', 'Link the idea to a card or a web address, or change its link'],
    ['Alt+Shift+O', 'Open the idea’s link'],
    ['Delete / Backspace', 'Delete the idea'],
    ['Ctrl+Z / Ctrl+Y', 'Undo / redo'],
    ['V N C G L P A M B', 'Rail tools (shown on each button)'],
    ['T', 'Label (text on the map), the same as L'],
    ['R / O', 'Place a rectangle / a circle'],
    ['Esc', 'Back to Select; close the map'],
  ]],
  ['Outline', [
    ['Enter', 'New line'],
    ['Tab / Shift+Tab', 'Indent / outdent'],
    ['Ctrl+Enter', 'Tick or untick a to-do'],
    ['# ## ###  -  1.  [ ]', 'Type at the start: heading 1 to 3, bullet, number, to-do'],
    ['#word', 'Tag the line'],
    ['Alt+Shift+↑ / ↓', 'Move the line up or down'],
    ['Alt+Shift+D', 'Due date'],
    ['Alt+Shift+F', 'Filter: open, done or a tag'],
    ['Alt+Shift+C / Alt+Shift+E', 'Collapse all / expand all'],
    ['Alt+Shift+Delete', 'Delete the line and the lines under it'],
    ['↑ / ↓', 'Previous / next line'],
    ['Backspace (at the start)', 'Outdent, or join with the line above'],
    ['Ctrl+Z / Ctrl+Y', 'Undo / redo'],
    ['Esc', 'Leave the line; close the outline'],
  ]],
  ['Page', [
    ['Enter', 'New block'],
    ['/', 'Block menu (at the start of a block)'],
    ['Alt+Shift+N', 'Insert menu: link, picture, code, date, footnote, mention…'],
    ['# ## ###  > -  1.  [ ]  ---', 'Type at the start: heading, quote, list, to-do, divider'],
    ['Alt+Shift+↑ / ↓', 'Move the block up or down'],
    ['↑ / ↓', 'Previous / next block'],
    ['Ctrl+Enter', 'Tick or untick a to-do'],
    ['Backspace (at the start)', 'Join with the block above'],
    ['Ctrl+Z / Ctrl+Y', 'Undo / redo'],
    ['V T H I G D E N K B', 'Rail tools (shown on each button)'],
    ['Esc', 'Leave the text; close the page'],
  ]],
  ['Slides', [
    ['↑ / ↓ / PageUp / PageDown', 'Previous / next slide'],
    ['Arrows / Shift+Arrows', 'Nudge the selected item 1 px / 10 px'],
    ['Delete / Backspace', 'Remove the selected item'],
    ['Ctrl+Z / Ctrl+Y', 'Undo / redo'],
    ['V H T I S P M E N O B', 'Rail tools (shown on each button)'],
    ['R / L', 'Draw a rectangle / a line'],
    ['Esc', 'Stop typing; back to Select; close the deck'],
  ]],
  ['Present', [
    ['→ / Space / Enter / PageDown', 'Next'],
    ['← / Backspace / PageUp', 'Previous'],
    ['Home / End', 'First / last'],
    ['S', 'Speaker notes'],
    ['G', 'Grid of all slides (board frames)'],
    ['B', 'Blank the screen (board frames)'],
    ['Number, then Enter', 'Go to that slide (board frames)'],
    ['Esc', 'Stop presenting'],
  ]],
];
const SHORTCUT_SCREEN = { board: 'Board', map: 'Map', outline: 'Outline', page: 'Page', slides: 'Slides' };

/** Keys as <kbd> chips: "Ctrl+Z / Ctrl+Y" → [Ctrl][Z] / [Ctrl][Y]. Text only, never HTML. */
function shortcutKeys(keys) {
  const out = h('span', { class: 'sckeys' });
  keys.split(' / ').forEach((alt, i) => {
    if (i) out.append(h('span', { class: 'scor' }, '/'));
    const parts = /^[A-Za-z]/.test(alt) && alt.includes('+') ? alt.split(/\+(?=.)/) : alt.startsWith('Z then ') ? alt.split(' then ') : [alt]; // Ctrl++ → Ctrl, +; Z then E → Z, E
    parts.forEach((k, j) => { if (j) out.append(h('span', { class: 'scplus' }, alt.startsWith('Z then ') ? 'then' : '+')); out.append(h('kbd', {}, k)); });
  });
  return out;
}
/** The sheet: every shortcut by screen, the screen you're on first, filtered as you type. */
function openShortcuts() {
  if ($('#scSheet')) return;
  const here = SHORTCUT_SCREEN[typeof tool === 'string' ? tool : 'board'] || 'Board';
  const order = [SHORTCUTS[0], ...SHORTCUTS.filter(g => g[0] === here), ...SHORTCUTS.slice(1).filter(g => g[0] !== here)];
  const q = h('input', { class: 'inp', type: 'search', placeholder: 'Search shortcuts…', 'aria-label': 'Search shortcuts' });
  const body = h('div', { class: 'scbody' }), none = h('p', { class: 'muted scnone', hidden: true }, 'No shortcut matches.');
  const secs = order.map(([name, rows]) => {
    const trs = rows.map(([k, d]) => { const tr = h('div', { class: 'scrow', role: 'listitem' }, shortcutKeys(k), h('span', { class: 'scwhat' }, d)); tr._t = (k + ' ' + d + ' ' + name).toLowerCase(); return tr; });
    const sec = h('section', { class: 'scsec' }, h('h4', {}, name === here ? name + ' · this screen' : name), h('div', { role: 'list', 'aria-label': name }, ...trs)); sec._rows = trs; return sec;
  });
  body.append(...secs, none);
  q.addEventListener('input', () => {
    const words = q.value.toLowerCase().split(/\s+/).filter(Boolean); let any = false;
    secs.forEach(s => { let n = 0; s._rows.forEach(r => { const ok = words.every(w => r._t.includes(w)); r.hidden = !ok; if (ok) n++; }); s.hidden = !n; if (n) any = true; });
    none.hidden = any;
  });
  const close = modal('Keyboard shortcuts', h('div', { id: 'scSheet' }, q, body), [h('button', { class: 'btn pri', onclick: () => close() }, 'Done')]);
  setTimeout(() => q.focus(), 0);
}
/** "?" (Shift+/ on most keyboards) opens the sheet — not while typing, not over a dialog, not while presenting. */
document.addEventListener('keydown', e => {
  if (e.key !== '?' || e.ctrlKey || e.metaKey || e.altKey) return;
  if (isTypingTarget(e.target) || document.querySelector('.modal-bg') || document.querySelector('#present, #dkpresent') || document.fullscreenElement) return;
  e.preventDefault(); e.stopPropagation(); openShortcuts();
}, true);
