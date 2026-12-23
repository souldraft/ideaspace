// Ideaspace — the Page tool's toolbars: the rail on the left (same look as the Board's, Slides' and Map's), the block
// toolbar along the top (block type, align, link, move, duplicate, undo / redo) and the settings panel on the right
// (the selected block's options, and the page's template, width and background). Shape, Line and Pen stay visible but
// switched off until free layout (Page step B). Links and 3D model links (Speckle) open in a new tab: nothing is
// loaded into the page, so the page makes no network calls. Loaded as a classic script after page.js; it uses ic,
// RAIL_ICONS and railPop from deckrail.js and mpDarkBg from maprail.js. Text only ever goes into textContent / values.
const PAGE_RAIL_ICONS = {
  select: RAIL_ICONS.select, text: RAIL_ICONS.text, heading: RAIL_ICONS.heading, picture: RAIL_ICONS.picture, table: 'M4 5h16v14H4z|M4 10h16|M4 15h16|M10 5v14',
  shape: RAIL_ICONS.shape, line: 'M5 19L19 5', divider: 'M3 12h18|M8 7h8|M8 17h8', embed: 'M9 7l-5 5 5 5|M15 7l5 5-5 5', pen: RAIL_ICONS.pen,
  sticky: RAIL_ICONS.sticky, columns: 'M4 5h7v14H4z|M13 5h7v14h-7z', background: RAIL_ICONS.background, trash: RAIL_ICONS.trash,
};
const PG_BAR_ICONS = {
  'al-left': 'M4 6h16|M4 10h10|M4 14h16|M4 18h10', 'al-center': 'M4 6h16|M7 10h10|M4 14h16|M7 18h10', 'al-right': 'M4 6h16|M10 10h10|M4 14h16|M10 18h10',
  link: 'M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1|M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1',
  up: 'M12 19V5|M6 11l6-6 6 6', down: 'M12 5v14|M6 13l6 6 6-6', dup: 'M8 8h11v11H8z|M5 16V5h11',
  insert: 'M12 5v14|M5 12h14', undo: 'M9 14L4 9l5-5|M4 9h10a6 6 0 0 1 0 12h-3', redo: 'M15 14l5-5-5-5|M20 9H10a6 6 0 0 0 0 12h3',
  settings: 'M4 6h10|M18 6h2|M14 4v4|M4 12h2|M10 12h10|M6 10v4|M4 18h12|M20 18h0|M16 16v4',
};
PG_BAR_ICONS.align = PG_BAR_ICONS['al-left']; // #93: the one align button (its icon follows the block)
const PG_LINK_ICON = PG_BAR_ICONS.link, PG_CUBE_ICON = 'M12 3l8 4.5v9L12 21l-8-4.5v-9z|M12 12l8-4.5|M12 12v9|M12 12L4 7.5';
const PAGE_KEYS = { v: 'select', t: 'text', h: 'heading', i: 'picture', g: 'table', d: 'divider', e: 'embed', n: 'sticky', k: 'columns', b: 'background', s: 'shape', l: 'line', p: 'pen' }; // the last three say why they are off
const STICKY_UI = [['yellow', 'Yellow', '#FFE9A8'], ['pink', 'Pink', '#FFD3E0'], ['green', 'Green', '#CFEFD4'], ['blue', 'Blue', '#CFE3FA']];
const PG_TURN = [['p', 'Text'], ['h1', 'Heading 1'], ['h2', 'Heading 2'], ['h3', 'Heading 3'], ['list', 'Bulleted list'], ['olist', 'Numbered list'], ['todo', 'To-do list'], ['quote', 'Quote'], ['callout', 'Callout'], ['sticky', 'Sticky note'], ['code', 'Code']];
const PG_ALIGNABLE = ['h1', 'h2', 'h3', 'p', 'quote', 'callout', 'sticky'];
const PG_SOON = 'Coming in layout mode'; // free placement: a page is one column of blocks until then

/* ---------- helpers ---------- */
const pgCur = () => (PG.doc && PG.focusId && PG.doc.blocks.find(b => b.id === PG.focusId)) || null;
const pgKeyOf = b => b.type === 'list' && b.ordered ? 'olist' : b.type;
const pgTypeName = b => b.type === 'link' && b.kind === 'speckle' ? '3D model link' : (PG_TYPES.find(t => t[0] === pgKeyOf(b)) || [0, 0, b.type])[2];
const pgCloseRailPops = () => document.querySelectorAll('.dkpop').forEach(x => x.remove());
/** A new block after the one you are in (or at the end), with the cursor in it. */
function pgInsert(type, extra) { const cur = pgCur(); pgAddAt(cur ? pgIdx(cur) + 1 : PG.doc.blocks.length, type, extra); }
function pgDup(b) { const c = structuredClone(b); c.id = uid(); pgChange(() => { PG.doc.blocks.splice(pgIdx(b) + 1, 0, c); }, c.id); }
/** Leave the text but keep the block selected: its handle gets the focus, so Del deletes it. */
function pgSelectBlock(id) {
  PG.focusId = id; pgChrome();
  const row = PG.root && PG.root.querySelector(`.pgrow[data-id="${CSS.escape(id)}"]`), m = row && row.querySelector('.pgmore'); if (m) m.focus({ preventScroll: true });
}
/** Page settings (width, background): null removes the setting. */
function pgSetPage(patch) { pgChange(() => { for (const [k, v] of Object.entries(patch)) { if (v == null) delete PG.doc[k]; else PG.doc[k] = v; } }, PG.focusId); }
/** The page's own colour, with text that stays readable on it (dark text on light colours, light on dark). */
function pgPaint(el, bg, texture) {
  const dark = !!bg && mpDarkBg(bg);
  el.classList.toggle('painted', !!bg); el.classList.toggle('pdark', !!bg && dark); el.classList.toggle('plight', !!bg && !dark);
  el.style.backgroundColor = bg || ''; paintToolBg(el, { background: bg, texture }); // #122
}
/** Redraw the rail, the toolbar and the panel for the block you are in, without touching the text you are typing. */
function pgChrome() {
  const w = PG.root; if (!w || !PG.doc) return;
  PG.chromeId = PG.focusId;
  w.querySelectorAll('.pgrow.cur').forEach(r => r.classList.remove('cur'));
  const row = PG.focusId && w.querySelector(`.pgrow[data-id="${CSS.escape(PG.focusId)}"]`); if (row) row.classList.add('cur');
  for (const [sel, fn] of [['.pgrail', pgRail], ['.pgbar', pgBar], ['.pgpanel', pgPanel]]) { const old = w.querySelector(sel); if (old) old.replaceWith(fn()); }
}

/* ---------- the rail ---------- */
function pgRail() {
  const cur = pgCur();
  const btn = (id, label, key, onclick, { on = false, off = '', cls = '', popup = false } = {}) => {
    const tip = railTip(label, key, off);
    const b = h('button', { class: 'tool pgt-' + id + (on ? ' on' : '') + (cls ? ' ' + cls : ''), type: 'button', 'data-tool': id, 'aria-label': tip, 'aria-keyshortcuts': key === 'Del' ? 'Delete' : key,
      'aria-pressed': popup || off ? null : String(on), 'aria-haspopup': popup ? 'dialog' : null, 'aria-disabled': off ? 'true' : null }, h('span', { class: 'ic' }, ic(PAGE_RAIL_ICONS[id])));
    b.addEventListener('click', e => { if (off) { toast(off[0].toUpperCase() + off.slice(1) + '.'); return; } onclick(e, b); });
    return b;
  };
  return h('aside', { class: 'trail pgrail', role: 'toolbar', 'aria-label': 'Page tools', 'aria-orientation': 'vertical' },
    btn('select', 'Select — Esc leaves the text and keeps the block selected', 'V', () => { if (cur) pgSelectBlock(cur.id); else pgFocusBlock(0, 'start'); }, { on: true, cls: 'sel' }),
    btn('text', 'Text', 'T', () => pgInsert('p')),
    btn('heading', 'Heading — 1, 2 or 3', 'H', (e, b) => pgHeadingMenu(b), { popup: true }),
    btn('picture', 'Picture', 'I', () => pgInsert('image')),
    btn('table', 'Table', 'G', () => pgInsert('table')),
    btn('shape', 'Shape', 'S', null, { off: PG_SOON }),
    btn('line', 'Line', 'L', null, { off: PG_SOON + ' (a Divider draws a line across the page)' }),
    btn('divider', 'Divider — a line across the page', 'D', () => pgInsert('divider')),
    btn('embed', 'Embed — a link, a 3D model link (Speckle), or part of an outline, map or card', 'E', (e, b) => pgEmbedMenu(b), { popup: true }),
    btn('pen', 'Pen', 'P', null, { off: PG_SOON }),
    btn('sticky', 'Sticky note', 'N', () => pgInsert('sticky')),
    btn('columns', 'Columns — text side by side', 'K', () => pgInsert('columns')),
    btn('background', 'Page background and width', 'B', (e, b) => pgBgMenu(b), { popup: true }),
    h('span', { class: 'rdiv', role: 'separator' }),
    btn('trash', cur ? `Delete the selected block (${pgTypeName(cur).toLowerCase()})` : 'Delete', 'Del', () => pgDeleteBlock(cur), { off: cur ? '' : 'click into a block first', cls: 'trash' }));
}
function pgHeadingMenu(anchor) {
  railPop(anchor, h('div', { class: 'pgpopcol' }, ...[['h1', 'Heading 1'], ['h2', 'Heading 2'], ['h3', 'Heading 3']].map(([t, l]) =>
    h('button', { class: 'btn dkopt pghm pghm-' + t, type: 'button', onclick: () => { pgCloseRailPops(); pgInsert(t); } }, l))), 'Headings');
}
function pgEmbedMenu(anchor) {
  const o = (icon, label, sub, fn) => h('button', { class: 'btn dkopt pgemb', type: 'button', onclick: () => { pgCloseRailPops(); fn(); } }, h('span', { class: 'pgembic', 'aria-hidden': 'true' }, ic(icon)), h('span', {}, h('b', {}, label), h('small', {}, sub)));
  railPop(anchor, h('div', { class: 'pgpopcol' },
    o(PG_LINK_ICON, 'Link', 'A web page; opens in a new tab', () => pgInsert('link', { kind: 'web' })),
    o(PG_CUBE_ICON, '3D model link', 'A Speckle share link; opens in a new tab', () => pgInsert('link', { kind: 'speckle' })),
    o(PAGE_RAIL_ICONS.embed, 'From another tool…', 'Part of an outline, a map or a board card, kept live', () => pgInsert('embed'))), 'Embed');
}
function pgBgMenu(anchor, button = '.pgrail [data-tool=background]') { // #122: the same picker as the board, with the page's width
  openBgPicker(anchor, { target: toolBgTarget({ what: 'page', title: 'Page background', get: () => PG.doc, change: fn => pgChange(fn, PG.focusId), button, extra: () => {
    const w = PG.doc.width || null;
    return h('div', { class: 'bgtheme bgwidth' }, h('span', {}, 'Width'), ...[[null, 'Normal'], ['wide', 'Wide']].map(([v, l]) => h('button', { class: 'pbtn' + (w === v ? ' on' : ''), type: 'button', 'aria-pressed': String(w === v),
      onclick: () => { pgSetPage({ width: v }); if (BG_OPEN) BG_OPEN.refresh({ focus: 'theme:' + l }); } }, l)));
  } }) });
}
/** Rail letters, and Del for the selected block, when you are not typing. */
function pgRailKey(e) {
  const t = e.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
  if (e.defaultPrevented || typing || e.ctrlKey || e.metaKey || e.altKey || !PG.root || !PG.root.isConnected) return false;
  const inPage = t === document.body || (t.closest && (t.closest('.pgrow') || t.closest('.pgrail')));
  if ((e.key === 'Delete' || e.key === 'Backspace') && inPage && pgCur()) { e.preventDefault(); pgDeleteBlock(pgCur()); return true; }
  const id = PAGE_KEYS[(e.key || '').toLowerCase()]; if (!id || e.shiftKey) return false;
  const b = PG.root.querySelector(`.pgrail [data-tool=${id}]`); if (!b) return false;
  e.preventDefault(); b.click(); return true;
}

/* ---------- the block toolbar along the top ---------- */
function pgBar() {
  const b = pgCur(), key = b && pgKeyOf(b), turnable = !!b && PG_TURN.some(t => t[0] === key), alignable = !!b && PG_ALIGNABLE.includes(b.type), i = b ? pgIdx(b) : -1, n = PG.doc.blocks.length;
  const B = (id, label, fn, { off = false, on = null, expanded = null } = {}) => {
    const tip = off ? `${label} — ${typeof off === 'string' ? off : 'click into a block first'}` : label; // #125: a disabled button says why
    const el = h('button', { class: 'pgbb pgb-' + id + (on ? ' on' : ''), type: 'button', 'aria-label': tip, title: tip, disabled: !!off, 'aria-pressed': on == null ? null : String(!!on), 'aria-expanded': expanded == null ? null : String(expanded) }, ic(PG_BAR_ICONS[id]));
    el.addEventListener('pointerdown', e => e.preventDefault()); // the cursor stays in the text
    el.addEventListener('click', () => fn(el)); return el;
  };
  const sep = () => h('span', { class: 'pgbsep', role: 'separator' });
  const type = h('select', { class: 'inp pgbtype', 'aria-label': 'Block type', disabled: !turnable },
    ...(turnable ? [] : [h('option', { value: '' }, b ? pgTypeName(b) : 'No block selected')]), ...PG_TURN.map(([t, l]) => h('option', { value: t, selected: key === t }, l)));
  type.addEventListener('change', () => { if (type.value && b) pgTurn(b, type.value); });
  const al = b && (b.align || 'left'), linkable = !!b && !['link', 'divider', 'embed', 'columns'].includes(b.type);
  return h('div', { class: 'pgbar', role: 'toolbar', 'aria-label': 'Block toolbar' }, pgInsertBtn(B), type, sep(),
    pgAlignBtn(b, alignable, al, B),
    B('link', b && b.url && linkable ? 'Edit the link' : 'Add a link to this block', el => pgLinkPop(b, el), { off: linkable ? '' : b ? 'this block can’t have a link' : 'click into a block first', on: linkable ? !!b.url : null }), sep(),
    pgMoreBtn(b, i, n), sep(),
    B('undo', 'Undo (Ctrl+Z)', () => pgHistory('undo')), B('redo', 'Redo (Ctrl+Y)', () => pgHistory('redo')),
    h('span', { class: 'pgbgrow' }),
    B('settings', PG.panelOpen ? 'Hide the settings' : 'Settings for this block and the page', () => { PG.panelOpen = !PG.panelOpen; pgChrome(); }, { expanded: !!PG.panelOpen }));
}
/** #93: one align button showing the current alignment; it opens the three choices. */
function pgAlignBtn(b, alignable, al, B) {
  const cur = alignable ? al : 'left', btn = B('align', 'Align: ' + cur, el => {
    const row = h('div', { class: 'dotrow' }, ...['left', 'center', 'right'].map(a => { const x = h('button', { type: 'button', class: 'pgbb pgb-al-' + a + (cur === a ? ' on' : ''), 'aria-label': 'Align ' + a, title: 'Align ' + a, 'aria-pressed': String(cur === a) }, ic(PG_BAR_ICONS['al-' + a]));
      x.addEventListener('pointerdown', e => e.preventDefault()); x.addEventListener('click', () => { pop.remove(); pgChange(() => { if (a === 'left') delete b.align; else b.align = a; }, b.id); }); return x; }));
    const pop = popover(el, h('div', { class: 'menu ctbpop', role: 'group', 'aria-label': 'Align' }, row)); pop.addEventListener('pointerdown', e => e.preventDefault());
  }, { off: alignable ? '' : b ? 'this block can’t be aligned' : 'click into a block first' });
  btn.replaceChildren(ic(PG_BAR_ICONS['al-' + cur])); return btn;
}
/** #93: ··· on the block bar: Move up, Move down, Duplicate, then Delete last. */
function pgMoreBtn(b, i, n) {
  const mb = h('button', { class: 'pgbb pgb-more', type: 'button', 'aria-label': 'More actions', title: b ? 'More' : 'More — click into a block first', 'aria-haspopup': 'menu', disabled: !b }, lic('more'));
  mb.addEventListener('pointerdown', e => e.preventDefault());
  mb.addEventListener('click', () => slimMenu(mb, [
    ['front', 'Move up (Alt+Shift+↑)', () => pgMove(b, -1), { off: i <= 0, cls: 'pgb-up' }], ['back', 'Move down (Alt+Shift+↓)', () => pgMove(b, 1), { off: i >= n - 1, cls: 'pgb-down' }],
    ['duplicate', 'Duplicate', () => pgDup(b), { cls: 'pgb-dup' }], 'hr', ['trash', 'Delete block', () => pgDeleteBlock(b), { danger: true, cls: 'pgb-del' }]]));
  return mb;
}
function pgLinkPop(b, anchor) {
  const inp = h('input', { class: 'inp', type: 'url', value: b.url || '', placeholder: 'https://…', maxLength: 2000, 'aria-label': 'Link address' });
  const save = () => { const v = inp.value.trim(), u = v ? safeUrl(v) : null;
    if (v && !u) { inp.classList.add('bad'); return toast('That address can’t be used — start it with https://'); }
    pop.remove(); pgChange(() => { if (u) b.url = u; else delete b.url; }, b.id); };
  const pop = popover(anchor, h('div', { class: 'pglinkpop', role: 'dialog', 'aria-label': 'Link' }, h('b', {}, 'Link'), inp,
    h('div', { class: 'pgprow' }, b.url ? h('button', { class: 'btn', type: 'button', onclick: () => { pop.remove(); pgChange(() => { delete b.url; }, b.id); } }, 'Remove') : null,
      h('button', { class: 'btn pri', type: 'button', onclick: save }, 'Save'))));
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); save(); } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); pop.remove(); pgFocus(b.id); } });
  setTimeout(() => inp.focus(), 0);
}
/** A block's link, shown under its text; it opens in a new tab. */
function pgUrlChip(b) {
  const u = b.url && safeUrl(b.url); if (!u) return null;
  let host = ''; try { host = new URL(u).host; } catch {}
  return h('a', { class: 'pgurl', href: u, target: '_blank', rel: 'noopener noreferrer', title: u }, '↗ ' + (host || u));
}
/** A link card: a title, the address, and Open. A 3D model link is the same card with a Speckle label. */
function pgLinkEl(b) {
  const sp = b.kind === 'speckle';
  const url = h('input', { class: 'pgcap pglinkurl', type: 'url', value: b.url || '', placeholder: sp ? 'Paste the model’s share link (https://…)' : 'Paste a web address (https://…)', maxLength: 2000, 'aria-label': sp ? '3D model link' : 'Web address' });
  const title = h('input', { class: 'pgcap pglinktitle', value: b.text || '', placeholder: sp ? 'Name of the model' : 'Title (optional)', maxLength: 300, 'aria-label': 'Link title' });
  const open = h('a', { class: 'btn pglinkopen', target: '_blank', rel: 'noopener noreferrer' }, 'Open ↗');
  const sync = () => { const u = safeUrl(url.value.trim()); if (u) { open.href = u; open.removeAttribute('aria-disabled'); open.tabIndex = 0; } else { open.removeAttribute('href'); open.setAttribute('aria-disabled', 'true'); open.tabIndex = -1; } };
  url.addEventListener('input', () => { pgTyping(); const v = url.value.trim(), u = safeUrl(v); if (u) b.url = u; else delete b.url; url.classList.toggle('bad', !!v && !u); sync(); pgQueue(); });
  title.addEventListener('input', () => { pgTyping(); b.text = title.value; pgQueue(); });
  for (const x of [url, title]) {
    x.addEventListener('focus', () => { PG.focusId = b.id; });
    x.addEventListener('keydown', e => { const mod = e.ctrlKey || e.metaKey, k = (e.key || '').toLowerCase();
      if (mod && (k === 'z' || k === 'y')) { e.preventDefault(); return pgHistory(k === 'y' || e.shiftKey ? 'redo' : 'undo'); }
      if (e.key === 'Escape') { e.preventDefault(); pgSelectBlock(b.id); }
      if (e.key === 'Enter') { e.preventDefault(); if (x === url) title.focus(); else url.focus(); } });
  }
  sync();
  return h('div', { class: 'pglink' + (sp ? ' speckle' : '') }, h('span', { class: 'pglinkic', 'aria-hidden': 'true' }, ic(sp ? PG_CUBE_ICON : PG_LINK_ICON)),
    h('div', { class: 'pglinkbody' }, h('span', { class: 'pglinkkind' }, sp ? '3D model · Speckle' : 'Link'), title, url,
      h('span', { class: 'pglinknote' }, 'Opens in a new tab. Nothing is loaded into this page.')), open);
}

/* ---------- #27 the + menu: a link, picture, table, divider, code, date, footnote, mention, or on to Slides ---------- */
const PG_INS_ICONS = { link: PG_LINK_ICON, picture: PAGE_RAIL_ICONS.picture, table: PAGE_RAIL_ICONS.table, divider: PAGE_RAIL_ICONS.divider, code: 'M8 7l-5 5 5 5|M16 7l5 5-5 5|M14 4l-4 16', date: 'M4 6h16v14H4z|M4 10h16|M8 3v5|M16 3v5',
  footnote: 'M4 9h8|M4 14h12|M4 19h8|M17 5.5l2.5-2V11', mention: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z|M16 8v5a2.5 2.5 0 0 0 5 0v-1a9 9 0 1 0-3.5 7.1', slides: 'M3 5h18v12H3z|M8 21h8|M12 17v4' };
const PG_REFS_MAX = 20; // footnotes, and mentions, on one block (the same number as in model/tools.js)
const pgNotesOf = b => (b && Array.isArray(b.notes) ? b.notes.filter(n => n && typeof n === 'object') : []);
const pgFind = id => PG.doc.blocks.find(x => x.id === id);
const PG_FIELDS = '.pgtext, .pgitem, .pgcell, .pgcap, .pglinkurl';
/** Where the cursor was when it left a block. */
function pgKeepCaret(b, row, el) {
  const n = [...row.querySelectorAll(PG_FIELDS)].indexOf(el); if (n < 0) return;
  let start = null, end = null; try { start = el.selectionStart; end = el.selectionEnd; } catch {}
  PG.caret = { id: b.id, n, start, end };
}
/** Back to the text, with the cursor where it was. */
function pgReturn(id) {
  const row = id && PG.root && PG.root.querySelector(`.pgrow[data-id="${CSS.escape(id)}"]`), c = PG.caret && PG.caret.id === id ? PG.caret : null;
  const el = row && c && row.querySelectorAll(PG_FIELDS)[c.n];
  if (el) { el.focus(); if (c.start != null) try { el.setSelectionRange(c.start, c.end); } catch {} return; }
  if (row) return pgFocus(id);
  const plus = PG.root && PG.root.querySelector('.pgb-insert'); if (plus) plus.focus({ preventScroll: true });
}
const pgPlus = () => PG.root.querySelector('.pgb-insert');
function pgInsertBtn(B) {
  const el = B('insert', 'Insert (Alt+Shift+N)', () => pgInsertMenu()); el.setAttribute('aria-haspopup', 'menu'); return el;
}
function pgInsertMenu() {
  const anchor = pgPlus(); if (!anchor) return;
  const live = document.activeElement, row = live && live.closest && live.closest('.pgrow'); if (row && pgFind(row.dataset.id)) pgKeepCaret(pgFind(row.dataset.id), row, live);
  const b = pgCur(), id = b && b.id, none = b ? '' : 'Click into a block first', div = b && b.type === 'divider';
  const full = (k, what) => none || (div ? 'A divider can’t have one' : (b[k] || []).length >= PG_REFS_MAX ? `This block has ${PG_REFS_MAX} ${what} already` : '');
  let pop = null;
  const item = (icon, label, fn, off = '') => h('button', { type: 'button', class: 'mitem', role: 'menuitem', 'data-ins': icon, 'aria-disabled': off ? 'true' : null, onclick: () => { if (off) return; pop.remove(); fn(); } },
    ic(PG_INS_ICONS[icon]), h('div', { class: 'pginsl' }, h('span', {}, label), off ? h('small', {}, off) : null));
  const menu = h('div', { class: 'menu ctbmenu pginsmenu', role: 'menu', 'aria-label': 'Insert' },
    item('link', 'Link', () => pgInsert('link', { kind: 'web' })), item('picture', 'Picture', () => pgInsert('image')), item('table', 'Table', () => pgInsert('table')), item('divider', 'Divider', () => pgInsert('divider')), item('code', 'Code', () => pgInsert('code')), h('hr'),
    item('date', 'Date…', () => pgDatePop(id)), item('footnote', 'Footnote…', () => pgNotePop(id, null, pgPlus()), full('notes', 'footnotes')), item('mention', 'Mention a card…', () => pgMentionPop(id), full('mentions', 'mentions')), h('hr'),
    item('slides', 'Send to Slides…', () => pgOpenSend(pgFind(id)), none || (div ? 'A divider can’t be sent' : SLIDES_TOOL ? '' : 'Slides aren’t available here')));
  menu.addEventListener('keydown', e => {
    const all = [...menu.querySelectorAll('button')], i = all.indexOf(document.activeElement), to = { ArrowDown: (i + 1) % all.length, ArrowUp: (i - 1 + all.length) % all.length, Home: 0, End: all.length - 1 }[e.key];
    if (to != null) { e.preventDefault(); e.stopPropagation(); all[to].focus({ preventScroll: false }); }
    else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); pop.remove(); pgReturn(id); }
  });
  pop = popover(anchor, menu); menu.querySelector('button').focus({ preventScroll: true });
}
document.addEventListener('keydown', e => {
  if (!e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey || e.code !== 'KeyN' || !PG.root || !PG.root.isConnected || !document.body.classList.contains('toolmode') || document.querySelector('.modal-bg, .pop:not(.closing), #dkpresent')) return;
  if (!pgPlus() || pgPlus().closest('[hidden]')) return; e.preventDefault(); pgInsertMenu();
});
/** Words into the text where the cursor was; with no text there, a new text block. Its own undo step. */
function pgPutWords(id, words) {
  const b = id && pgFind(id), c = PG.caret && PG.caret.id === id && PG.caret.start != null ? PG.caret : null, isText = b && PG_TEXT.includes(b.type), items = b && c && (b.type === 'list' || b.type === 'todo') && b.items[c.n] !== undefined;
  clearTimeout(PG.typingT); PG.typingT = 0;
  if (!isText && !items) { pgInsert('p', { text: words }); return pgFocus(PG.focusId); }
  const was = isText ? b.text || '' : b.type === 'todo' ? b.items[c.n].t : b.items[c.n], s = c ? Math.min(c.start, was.length) : was.length, e = c ? Math.min(c.end, was.length) : was.length;
  const left = was.slice(0, s), right = was.slice(e), put = (/\S$/.test(left) && !/[(\[“"'/]$/.test(left) ? ' ' : '') + words + (/^[\p{L}\p{N}]/u.test(right) ? ' ' : ''), now = left + put + right;
  pgChange(() => { if (isText) b.text = now; else if (b.type === 'todo') b.items[c.n].t = now; else b.items[c.n] = now; }, b.id, left.length + put.length, items ? c.n : undefined);
}
const pgSmallPop = (label, cls) => h('div', { class: 'pglinkpop mplinkpop ' + cls, role: 'dialog', 'aria-label': label });
function pgDatePop(id) {
  const d = new Date(), two = n => String(n).padStart(2, '0'), box = pgSmallPop('Date', 'pgdatepop');
  const inp = h('input', { class: 'inp', type: 'date', value: `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`, 'aria-label': 'Date' }), say = h('p', { class: 'mplsay', role: 'status' });
  const words = () => { const [y, m, day] = inp.value.split('-').map(Number); if (!y) return ''; const x = new Date(2000, m - 1, day); x.setFullYear(y); return x.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }); };
  const sync = () => { say.textContent = words() || 'Choose a day.'; go.disabled = !words(); }, save = () => { const w = words(); if (!w) return inp.focus(); pop.remove(); pgPutWords(id, w); };
  const go = h('button', { class: 'btn pri', type: 'button', onclick: save }, 'Insert');
  box.append(h('b', {}, 'Date'), inp, say, h('div', { class: 'pgprow' }, go));
  box.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); pop.remove(); pgReturn(id); } else if (e.key === 'Enter' && e.target === inp) { e.preventDefault(); save(); } });
  inp.addEventListener('input', sync); sync(); const pop = popover(pgPlus(), box); setTimeout(() => inp.focus({ preventScroll: true }), 0);
}
/** A search box with a list under it (arrows and Enter pick): hits(words) gives { id, type, name, sub }. */
function pgPicker({ label, hint, none, head, hits, pick, after }) {
  let at = -1, rows = [];
  const list = h('div', { class: 'mplist', id: 'pgplist', role: 'listbox', 'aria-label': label }), say = h('p', { class: 'mplsay', role: 'status' });
  const inp = h('input', { class: 'inp pgpick', type: 'text', placeholder: hint, maxLength: 200, role: 'combobox', autocomplete: 'off', 'aria-label': label, 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': 'pgplist' }); inp.spellcheck = false;
  const mark = i => { at = i; rows.forEach((r, j) => { r.el.classList.toggle('on', j === i); r.el.setAttribute('aria-selected', String(j === i)); }); if (rows[i]) { inp.setAttribute('aria-activedescendant', rows[i].el.id); rows[i].el.scrollIntoView({ block: 'nearest' }); } else inp.removeAttribute('aria-activedescendant'); };
  const fill = () => {
    const v = inp.value.trim(), got = hits(v); rows = got.map((x, i) => { const el = h('div', { class: 'mplopt', role: 'option', id: 'pgpopt' + i, 'aria-selected': 'false', onclick: () => pick(x) }, lic(LIC_OF[x.type] || 'card'), h('span', {}, h('span', {}, x.name.slice(0, 120)), h('small', {}, x.sub)));
      el.addEventListener('pointerdown', e => e.preventDefault()); return { el, x }; });
    list.replaceChildren(...(rows.length && !v ? [h('div', { class: 'mplhead', role: 'presentation' }, head)] : []), ...rows.map(r => r.el)); list.hidden = !rows.length; inp.setAttribute('aria-expanded', String(!!rows.length));
    say.textContent = rows.length ? '' : v ? none : ''; say.hidden = !say.textContent; mark(v && rows.length ? 0 : -1); if (after) after();
  };
  inp.addEventListener('input', fill);
  inp.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); if (rows[at]) pick(rows[at].x); }
    else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && rows.length) { e.preventDefault(); mark(e.key === 'ArrowDown' ? (at + 1) % rows.length : (at <= 0 ? rows.length : at) - 1); }
  });
  return { inp, list, say, fill };
}

/* ---------- #28 footnotes and sources ---------- */
/** Each footnote's number, counted through the page: "block/footnote" → 1, 2, 3… */
function pgNoteNums(blocks) { const m = new Map(); for (const b of blocks) for (const n of pgNotesOf(b)) m.set(b.id + '/' + n.id, m.size + 1); return m; }
const pgHost = u => { try { return new URL(u).host.replace(/^www\./, ''); } catch { return u; } };
const pgNoteWords = n => { const t = typeof n.text === 'string' ? n.text.trim() : '', u = typeof n.url === 'string' ? safeUrl(n.url) : null; return [t, u && u !== t ? u : ''].filter(Boolean).join(' · '); };
/** The footnotes and mentions of a block that turns into, or joins, another one go along. */
function pgMoveRefs(from, to) {
  if (from === to || to.type === 'divider') return;
  if (from.notes && from.notes.length) { const have = new Set((to.notes || []).map(n => n.id)); to.notes = [...(to.notes || []), ...from.notes.map(n => (have.has(n.id) ? { ...n, id: uid() } : n))].slice(0, PG_REFS_MAX); }
  if (from.mentions && from.mentions.length) { const have = new Set((to.mentions || []).map(m => m.card)); to.mentions = [...(to.mentions || []), ...from.mentions.filter(m => !have.has(m.card))].slice(0, PG_REFS_MAX); }
  delete from.notes; delete from.mentions;
}
/** Under a block: its footnote numbers and the cards it mentions. */
function pgRefsEl(b) {
  const notes = pgNotesOf(b), men = b.mentions || []; if (!notes.length && !men.length) return null;
  const el = h('div', { class: 'pgrefs' }, ...notes.map(n => { const i = PG.nums.get(b.id + '/' + n.id), w = pgNoteWords(n);
    return h('button', { class: 'pgref', type: 'button', 'data-note': n.id, 'aria-haspopup': 'dialog', 'aria-label': `Footnote ${i}: ${w}. Edit`, title: w, onclick: e => pgNotePop(b.id, n.id, e.currentTarget) }, String(i)); }),
  ...men.map(m => { const i = mpLinkInfo({ link: m }), gone = i.kind === 'gone', name = gone ? m.title || 'Card' : i.name;
    return h('span', { class: 'pgmen' + (gone ? ' gone' : ''), 'data-card': m.card }, h('button', { class: 'pgmeno', type: 'button', 'aria-label': gone ? `${name}: ${i.where}` : `Open the ${i.what.toLowerCase()} “${name}”`, title: gone ? i.head : name, onclick: e => pgMentionOpen(b.id, m, e.currentTarget) }, lic(gone ? 'card' : i.icon), h('span', {}, name)),
      h('button', { class: 'pgmenx', type: 'button', 'aria-label': `Remove the mention of “${name}”`, title: 'Remove', onclick: () => pgMentionRemove(b.id, m.card) }, lic('close'))); }));
  el.addEventListener('keydown', e => { if (e.key !== 'Delete' && e.key !== 'Backspace') return; const r = e.target.closest('.pgref'), m = e.target.closest('.pgmen'); // Del here is for this footnote, not for the block
    e.preventDefault(); e.stopPropagation(); if (r) pgNoteRemove(b.id, r.dataset.note); else if (m) pgMentionRemove(b.id, m.dataset.card); });
  return el;
}
/** The list at the foot of the page. A web address opens in a new tab, and only when you click it. */
function pgSourcesEl(blocks) {
  const li = [];
  for (const b of blocks) for (const n of pgNotesOf(b)) {
    const i = PG.nums.get(b.id + '/' + n.id), u = n.url && safeUrl(n.url), card = n.card && mpLinkInfo({ link: { card: n.card, board: n.board } });
    li.push(h('li', {}, h('button', { class: 'pgref', type: 'button', 'aria-label': `Go to footnote ${i} in the text`, title: 'Go to it in the text', onclick: () => pgFocusNote(b.id, n.id) }, String(i)),
      h('span', { class: 'pgsrct' }, n.text ? h('span', {}, n.text) : null, u ? h('a', { class: 'pgurl', href: u, target: '_blank', rel: 'noopener noreferrer', title: u }, n.text ? '↗ ' + pgHost(u) : u) : null),
      card && card.kind === 'card' ? h('button', { class: 'btn pgsrccard', type: 'button', onclick: e => { const el = e.currentTarget; pgShowCard(n, () => pgFocusNote(b.id, n.id), el); } }, 'Show card') : null));
  }
  return li.length ? h('section', { class: 'pgsources', 'aria-label': 'Sources' }, h('h2', {}, 'Sources'), h('ol', {}, ...li)) : null;
}
function pgFocusNote(id, note) { const el = PG.root && PG.root.querySelector(`.pgrow[data-id="${CSS.escape(id)}"] .pgref[data-note="${CSS.escape(note)}"]`); if (el) { el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'nearest' }); } }
function pgNoteRemove(id, note) {
  pgChange(() => { const b = pgFind(id); b.notes = b.notes.filter(n => n.id !== note); if (!b.notes.length) delete b.notes; }); pgReturn(id);
  toast('Footnote removed', 'Undo', () => pgHistory('undo'), 8000);
}
/** Link cards whose words match, the newest first. */
function pgCiteHits(q, max = 8) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean), out = [];
  for (const c of Object.values(S.cards).filter(c => c.type === 'link' && !c.trashed && c.url && safeUrl(c.url)).sort((a, b) => (b.created || 0) - (a.created || 0))) {
    if (out.length >= max) break; const hay = (cardText(c) + ' ' + c.url).toLowerCase();
    if (words.every(w => hay.includes(w)) && alive(c)) out.push({ id: c.id, type: 'link', name: String(label(c) || pgHost(c.url)).split('\n')[0], sub: pgHost(c.url) + ' · ' + boardTitle(c.board) });
  }
  return out;
}
/** The footnote window: words, an address, or one of your saved links (its title and address are copied). */
function pgNotePop(id, note, anchor) {
  const b = pgFind(id), n = note && pgNotesOf(b).find(x => x.id === note), box = pgSmallPop(n ? 'Edit the footnote' : 'Footnote', 'pgnotepop'); if (!b) return;
  let from = n && n.card ? { card: n.card, board: n.board, url: n.url } : null;
  const back = () => { if (n) pgFocusNote(id, note); else pgReturn(id); };
  const text = h('textarea', { class: 'inp pgnotet', rows: 2, maxLength: 1000, placeholder: 'A note, or the name of the source', 'aria-label': 'Footnote text' }); text.value = n ? n.text : '';
  const url = h('input', { class: 'inp pgnoteu', type: 'text', inputMode: 'url', value: n && n.url || '', maxLength: 4000, placeholder: 'https://… (optional)', autocomplete: 'off', 'aria-label': 'Web address' }), say = h('p', { class: 'mplsay', role: 'status', hidden: true }), card = h('div', { class: 'pgnotec' });
  url.spellcheck = false;
  const tell = t => { say.textContent = t; say.hidden = !t; place(); };
  const place = () => { if (pop && pop.isConnected && anchor.isConnected) placePop(pop, anchor.getBoundingClientRect(), 'below'); };
  const showCard = () => { const i = from && mpLinkInfo({ link: { card: from.card, board: from.board, title: text.value } });
    card.replaceChildren(...(!i ? [] : i.kind === 'card' ? [h('span', {}, 'From your card “' + i.name + '”'), ...(n && n.card === from.card ? [h('button', { class: 'btn', type: 'button', onclick: () => { pop.remove(); pgShowCard(from, back, anchor); } }, 'Show card')] : [])] : [h('span', {}, i.head + '. The footnote keeps its own copy.')])); card.hidden = !i; };
  const pick = h => { const c = S.cards[h.id]; if (!c) return; from = { card: c.id, board: c.board, url: c.url }; url.value = c.url; url.classList.remove('bad'); if (!text.value.trim()) text.value = h.name.slice(0, 1000); pk.inp.value = ''; pk.fill(); showCard(); tell(''); go.focus({ preventScroll: true }); };
  const pk = pgPicker({ label: 'Search your saved links', hint: 'Search your saved links…', none: 'No saved link has these words.', head: 'Saved links', hits: q => pgCiteHits(q, q ? 8 : 3), pick, after: () => place() });
  const save = () => {
    let t = text.value.trim(), u = url.value.trim(); const pasted = !u && !/\s/.test(t) && mpLinkTyped(t); if (pasted && pasted.url && safeUrl(pasted.url)) { u = pasted.url; t = ''; } // only an address in the words
    let ok = ''; if (u) { const x = mpLinkTyped(u); ok = x && x.url && safeUrl(x.url) || ''; if (!ok) { url.classList.add('bad'); tell('That address can’t be used. Start it with https://'); return url.focus(); } }
    if (!t && !ok) { tell('Type a note, or paste a web address.'); return text.focus(); }
    const one = { id: n ? n.id : uid(), text: t.slice(0, 1000) }; if (ok) one.url = ok; if (from && ok === from.url) { one.card = from.card; if (from.board) one.board = from.board; }
    pop.remove(); pgChange(() => { const x = pgFind(id); x.notes = n ? x.notes.map(y => (y.id === n.id ? one : y)) : [...(x.notes || []), one]; }); back();
  };
  const go = h('button', { class: 'btn pri', type: 'button', onclick: save }, n ? 'Save' : 'Add');
  text.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); save(); } });
  url.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); save(); } });
  url.addEventListener('input', () => { url.classList.remove('bad'); tell(''); });
  box.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); pop.remove(); back(); } });
  box.append(h('b', {}, n ? `Footnote ${PG.nums.get(id + '/' + note)}` : 'Footnote'), text, url, card, say, pk.inp, pk.say, pk.list, h('div', { class: 'pgprow' }, n ? h('button', { class: 'btn', type: 'button', onclick: () => { pop.remove(); pgNoteRemove(id, note); } }, 'Remove') : null, go));
  let pop = null; pk.fill(); showCard(); pop = popover(anchor, box); setTimeout(() => text.focus({ preventScroll: true }), 0);
}

/* ---------- #27 mentions: a card or a board, opened beside the page ---------- */
function pgMentionPop(id) {
  const box = pgSmallPop('Mention a card', 'pgmenpop');
  const add = x => { pop.remove(); const c = S.cards[x.id], one = { card: x.id, ...(c ? { board: c.board } : {}), title: x.name.slice(0, 200) };
    pgChange(() => { const b = pgFind(id); if (!(b.mentions || []).some(m => m.card === one.card)) b.mentions = [...(b.mentions || []), one]; }); pgReturn(id); };
  const pk = pgPicker({ label: 'Words from a card or a board', hint: 'Words from a card or a board…', none: 'No card or board has these words.', head: 'Recent boards', hits: q => mpLinkHits(q), pick: add, after: () => { if (pop && pop.isConnected) placePop(pop, pgPlus().getBoundingClientRect(), 'below'); } });
  box.append(h('b', {}, 'Mention a card or a board'), pk.inp, pk.say, pk.list);
  box.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); pop.remove(); pgReturn(id); } });
  let pop = null; pk.fill(); pop = popover(pgPlus(), box); setTimeout(() => pk.inp.focus({ preventScroll: true }), 0);
}
function pgMentionRemove(id, card) {
  pgChange(() => { const b = pgFind(id); b.mentions = b.mentions.filter(m => m.card !== card); if (!b.mentions.length) delete b.mentions; }); pgReturn(id);
  toast('Mention removed', 'Undo', () => pgHistory('undo'), 8000);
}
function pgMentionOpen(id, m, anchor) { pgShowCard(m, () => { const el = PG.root.querySelector(`.pgrow[data-id="${CSS.escape(id)}"] .pgmen[data-card="${CSS.escape(m.card)}"] .pgmeno`); if (el) el.focus({ preventScroll: true }); }, anchor); }
/** Show a card beside the page (or on its board, when the side peek can't); a card that is gone says why. */
function pgShowCard(l, back, anchor) {
  const i = mpLinkInfo({ link: { card: l.card, board: l.board, title: l.title || l.text } });
  if (i.kind === 'gone') { const box = pgSmallPop(i.head, 'pggonepop'), shut = () => { pop.remove(); back(); }, pop = popover(anchor, box);
    box.append(h('b', {}, i.head), h('p', { class: 'mplwhy' }, i.why), h('div', { class: 'pgprow' }, h('button', { class: 'btn', type: 'button', onclick: shut }, 'Close')));
    box.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); shut(); } }); return setTimeout(() => box.querySelector('.btn').focus({ preventScroll: true }), 0); }
  if (i.space || !['note', 'link', 'image', 'todo', 'board'].includes(i.c.type)) return pgCardGo(i);
  openPeek(i.card, { goBoard: () => pgCardGo(i), onClose: () => { if (!PG.root || !PG.root.isConnected) return false; drawPage(); back(); } }); // the card may have a new name
}
/** Leave the page for the card on its board; the message there has the way back. */
async function pgCardGo(i) {
  const doc = PG.doc.id, at = PG.focusId; if (PG.saveT) await pgSave();
  await setTool('board'); const board = i.space || i.what === 'Board';
  if (board) openBoard(i.card); else { goToCard(S.cards[i.card]); setTimeout(() => select(i.card), 120); }
  toast(board ? `Opened “${boardTitle(i.card)}”` : `This is “${i.name.slice(0, 40)}” on its board`, 'Back to the page', async () => { await setTool('page'); PG.focusId = at; toolDocOpen = doc; await renderTool(); }, 20000);
}

/* ---------- #28 the same in a slide's copy: small numbers, and Sources at the end (numbered from 1 in each copy) ---------- */
function pgStaticNums(el, notes, all) {
  const list = pgNotesOf({ notes }).map(pgNoteWords).filter(Boolean).slice(0, PG_REFS_MAX); if (!list.length) return;
  const nums = list.map(w => all.push(w)); let at = el;
  while (/^(UL|OL|TABLE|TBODY|TR|FIGURE)$/.test(at.tagName) || at.classList.contains('pgscols')) { const last = at.lastElementChild; if (!last) break; if (last.tagName === 'IMG') { const cap = h('figcaption'); at.append(cap); at = cap; break; } at = last; }
  at.append(h('sup', { class: 'pgssup' }, nums.join(', ')));
}
const pgSourcesHeight = blocks => { const w = blocks.flatMap(b => pgNotesOf(b)).map(pgNoteWords).filter(Boolean); return w.length ? 48 + w.reduce((a, t) => a + 24 * Math.max(1, Math.ceil(t.length / 80)), 0) : 0; };
/** A copied section as plain words (Detach), with [1] after a block that has a footnote and the sources at the end. */
function pgWithSources(blocks, words) {
  const all = [], out = (blocks || []).map(b => { const list = pgNotesOf(b).map(pgNoteWords).filter(Boolean), t = words(b); return list.length ? t + (t ? ' ' : '') + list.map(w => `[${all.push(w)}]`).join('') : t; }).filter(Boolean);
  return [...out, ...(all.length ? ['', 'Sources', ...all.map((w, i) => `${i + 1}. ${w}`)] : [])].join('\n');
}

/* ---------- the settings panel on the right ---------- */
function pgPanel() {
  const b = pgCur(), doc = PG.doc;
  const sec = (title, ...kids) => h('section', { class: 'pgpsec' }, h('h3', {}, title), ...kids.filter(Boolean));
  const opt = (label, on, fn, extra = {}) => h('button', Object.assign({ class: 'pbtn' + (on ? ' on' : ''), type: 'button', 'aria-pressed': on == null ? null : String(!!on), onclick: fn }, extra), label);
  const row = (...k) => h('div', { class: 'pgprow' }, ...k.filter(Boolean)), lab = t => h('span', { class: 'pgplab' }, t);
  let blk;
  if (!b) blk = sec('Block', h('p', { class: 'pgpnote' }, 'Click into a block to see its settings here.'));
  else {
    const k = [];
    if (b.type === 'callout') k.push(lab('Kind'), row(...PG_TONES.map(([t, e, l]) => opt(e + ' ' + l, (b.tone || 'note') === t, () => pgChange(() => { b.tone = t; }, b.id)))));
    if (b.type === 'sticky') k.push(lab('Colour'), row(...STICKY_UI.map(([c, l, hex]) => h('button', { class: 'sw pgsw' + ((b.color || 'yellow') === c ? ' on' : ''), type: 'button', style: 'background:' + hex, 'aria-label': l, title: l,
      'aria-pressed': String((b.color || 'yellow') === c), onclick: () => pgChange(() => { b.color = c; }, b.id) }))));
    if (b.type === 'columns') k.push(lab('Columns'), row(
      opt('Two', b.cols.length === 2, () => pgChange(() => { b.cols = [b.cols[0], b.cols.slice(1).filter(Boolean).join('\n\n')]; }, b.id)), // the third column's text joins the second
      opt('Three', b.cols.length === 3, () => pgChange(() => { while (b.cols.length < 3) b.cols.push(''); }, b.id))));
    if (b.type === 'table') { const r = b.rows, c = r[0].length; k.push(lab(`Table · ${r.length} rows × ${c} columns`), row(
      opt('＋ Row', null, () => pgChange(() => { r.push(r[0].map(() => '')); }, b.id)), opt('＋ Column', null, () => pgChange(() => { r.forEach(x => x.push('')); }, b.id)),
      opt('− Row', null, () => pgChange(() => { r.pop(); }, b.id), { disabled: r.length < 2 }), opt('− Column', null, () => pgChange(() => { r.forEach(x => x.pop()); }, b.id), { disabled: c < 2 }))); }
    if (b.type === 'image') k.push(row(opt(b.src ? 'Replace the picture' : 'Choose a picture', null, () => pgPickPicture(b))));
    if (b.type === 'link') k.push(lab('Kind'), row(opt('Web page', b.kind !== 'speckle', () => pgChange(() => { b.kind = 'web'; }, b.id)), opt('3D model (Speckle)', b.kind === 'speckle', () => pgChange(() => { b.kind = 'speckle'; }, b.id))));
    if (b.type === 'embed') k.push(row(b.ref ? opt('↗ Open the source', null, () => pgOpenEmbed(b)) : null, opt('Change the source…', null, () => pgEmbedPicker(b))));
    if (PG_ALIGNABLE.includes(b.type)) k.push(lab('Align'), row(...['left', 'center', 'right'].map(a => opt(a[0].toUpperCase() + a.slice(1), (b.align || 'left') === a, () => pgChange(() => { if (a === 'left') delete b.align; else b.align = a; }, b.id)))));
    k.push(lab('Block'), row(opt('Duplicate', null, () => pgDup(b)), SLIDES_TOOL && b.type !== 'divider' ? opt('Send to Slides', null, () => pgOpenSend(b)) : null, opt('Delete', null, () => pgDeleteBlock(b), { class: 'pbtn danger' })));
    blk = sec(pgTypeName(b), ...k);
  }
  const tpl = h('select', { class: 'inp pgtpl', 'aria-label': 'Template' }, ...Object.entries(PG_TEMPLATE_INFO).map(([k2, [n]]) => h('option', { value: k2, selected: doc.template === k2 }, n)));
  tpl.addEventListener('change', () => pgChange(() => { doc.template = tpl.value; if (tpl.value === 'sop' && !doc.props.version) { doc.props.version = '1.0'; doc.props.status = 'draft'; } }));
  const page = sec('Page', lab('Template'), tpl, lab('Width'), row(opt('Normal', doc.width !== 'wide', () => pgSetPage({ width: null })), opt('Wide', doc.width === 'wide', () => pgSetPage({ width: 'wide' }))),
    lab('Background'), row(h('button', { class: 'pbtn pgbgbtn', type: 'button', 'aria-haspopup': 'dialog', onclick: e => pgBgMenu(e.currentTarget, '.pgpanel .pgbgbtn') },
      h('span', { class: 'pgbgchip', style: doc.background ? 'background-color:' + doc.background : '', 'aria-hidden': 'true' }), 'Colour and texture')),
    lab(PG_SOON), row(...['Page size', 'Margins', 'Guides'].map(t => opt(t, null, null, { disabled: true, title: `${t} — ${PG_SOON}` })))); // #125
  return h('aside', { class: 'pgpanel' + (PG.panelOpen ? ' open' : ''), 'aria-label': 'Block and page settings' }, blk, page);
}
