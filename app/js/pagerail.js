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
  undo: 'M9 14L4 9l5-5|M4 9h10a6 6 0 0 1 0 12h-3', redo: 'M15 14l5-5-5-5|M20 9H10a6 6 0 0 0 0 12h3',
  settings: 'M4 6h10|M18 6h2|M14 4v4|M4 12h2|M10 12h10|M6 10v4|M4 18h12|M20 18h0|M16 16v4',
};
PG_BAR_ICONS.align = PG_BAR_ICONS['al-left']; // #93: the one align button (its icon follows the block)
const PG_LINK_ICON = PG_BAR_ICONS.link, PG_CUBE_ICON = 'M12 3l8 4.5v9L12 21l-8-4.5v-9z|M12 12l8-4.5|M12 12v9|M12 12L4 7.5';
const PAGE_KEYS = { v: 'select', t: 'text', h: 'heading', i: 'picture', g: 'table', d: 'divider', e: 'embed', n: 'sticky', k: 'columns', b: 'background', s: 'shape', l: 'line', p: 'pen' }; // the last three say why they are off
const STICKY_UI = [['yellow', 'Yellow', '#FFE9A8'], ['pink', 'Pink', '#FFD3E0'], ['green', 'Green', '#CFEFD4'], ['blue', 'Blue', '#CFE3FA']];
const PAGE_BGS = [['', 'None (follows the theme)'], ['#FFFFFF', 'White'], ['#F7F1E5', 'Cream'], ['#FFF6D8', 'Butter'], ['#E9F2EC', 'Mint'], ['#E8EFF8', 'Sky'], ['#FBEAE4', 'Blush'],
  ['#14110F', 'Ink'], ['#1F3B36', 'Pine'], ['#23314F', 'Navy']];
const PG_TURN = [['p', 'Text'], ['h1', 'Heading 1'], ['h2', 'Heading 2'], ['h3', 'Heading 3'], ['list', 'Bulleted list'], ['olist', 'Numbered list'], ['todo', 'To-do list'], ['quote', 'Quote'], ['callout', 'Callout'], ['sticky', 'Sticky note']];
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
function pgPaint(el, bg) {
  const dark = !!bg && mpDarkBg(bg);
  el.classList.toggle('painted', !!bg); el.classList.toggle('pdark', !!bg && dark); el.classList.toggle('plight', !!bg && !dark);
  el.style.background = bg || '';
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
function pgBgMenu(anchor) {
  const d = PG.doc;
  railPop(anchor, h('div', { class: 'pgpopcol pgbgpop' }, h('b', {}, 'Page background'), pgBgSwatches(true), h('b', {}, 'Width'),
    h('div', { class: 'pgprow' }, ...[[null, 'Normal'], ['wide', 'Wide']].map(([v, l]) => h('button', { class: 'pbtn' + ((d.width || null) === v ? ' on' : ''), type: 'button', 'aria-pressed': String((d.width || null) === v),
      onclick: () => { pgCloseRailPops(); pgSetPage({ width: v }); } }, l)))), 'Page background and width');
}
function pgBgSwatches(fromRail) {
  const now = PG.doc.background || '';
  return h('div', { class: 'swrow pgbgs', role: 'group', 'aria-label': 'Page background' }, ...PAGE_BGS.map(([c, l]) => h('button', { class: 'sw' + (now === c ? ' on' : '') + (c ? '' : ' none'), type: 'button',
    style: c ? 'background:' + c : '', 'aria-label': l, title: l, 'aria-pressed': String(now === c), onclick: () => { if (fromRail) pgCloseRailPops(); pgSetPage({ background: c || null }); } })));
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
  return h('div', { class: 'pgbar', role: 'toolbar', 'aria-label': 'Block toolbar' }, type, sep(),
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
    lab('Background'), pgBgSwatches(false),
    lab(PG_SOON), row(...['Page size', 'Margins', 'Guides'].map(t => opt(t, null, null, { disabled: true, title: `${t} — ${PG_SOON}` })))); // #125
  return h('aside', { class: 'pgpanel' + (PG.panelOpen ? ' open' : ''), 'aria-label': 'Block and page settings' }, blk, page);
}
