// Ideaspace — the Page tool (step 2.8, step A): documents as blocks in a column (store `pages`).
// Blocks: headings, text, lists, to-dos, quote, callout, picture, divider, table, and live read-only embeds of an
// outline, a map or a board card. Templates: blank, portfolio, presentation, notes, SOP (with version, owner,
// review date and status). Keys: Enter new block · Backspace joins · "# " "## " "- " "1. " "[ ] " "> " "---" "/" ·
// Alt+Shift+↑↓ moves a block. A block (or a heading with its section) can be sent to Slides.
// Loaded as a classic script after map.js. Text only ever goes into textContent / values. Pictures are kept in the
// page as data: URLs; nothing is fetched from the network.
const PG = { doc: null, undo: [], redo: [], saveT: 0, root: null, typingT: 0, focusId: null, focusAt: null, src: { outlines: new Map(), maps: new Map(), nodes: new Map() } };
const PG_TEXT = ['h1', 'h2', 'h3', 'p', 'quote', 'callout', 'sticky', 'code'];
const PG_TYPES = [['p', '¶', 'Text'], ['h1', 'H1', 'Heading 1'], ['h2', 'H2', 'Heading 2'], ['h3', 'H3', 'Heading 3'], ['list', '•', 'Bulleted list'], ['olist', '1.', 'Numbered list'], ['todo', '☐', 'To-do list'],
  ['quote', '❝', 'Quote'], ['callout', '💡', 'Callout'], ['divider', '—', 'Divider'], ['image', '🖼', 'Picture'], ['table', '▦', 'Table'], ['sticky', '🗒', 'Sticky note'], ['columns', '▥', 'Columns'], ['code', '</>', 'Code'], ['link', '🔗', 'Link'], ['embed', '⧉', 'Embed from another tool…']];
const PG_TONES = [['note', 'ℹ️', 'Note'], ['tip', '💡', 'Tip'], ['warn', '⚠️', 'Warning']];
const PG_STATUS = ['draft', 'in review', 'approved', 'retired'];
const PG_TEMPLATE_INFO = { blank: ['Blank', 'An empty page.'], portfolio: ['Portfolio', 'Who you are, selected work, contact.'], presentation: ['Presentation', 'A talk or pitch, section by section.'], notes: ['Notes', 'Meeting or study notes with actions.'], sop: ['SOP', 'A standard procedure with version, owner, review date and status.'] };

/** A fresh block of a type. */
function pgBlock(type, extra = {}) {
  const b = { id: uid(), type: type === 'olist' ? 'list' : type };
  if (PG_TEXT.includes(b.type)) b.text = '';
  if (b.type === 'callout') b.tone = 'note';
  if (b.type === 'list') { b.ordered = type === 'olist'; b.items = ['']; }
  if (b.type === 'todo') b.items = [{ t: '', d: false }];
  if (b.type === 'table') b.rows = [['', ''], ['', '']];
  if (b.type === 'sticky') b.color = 'yellow';
  if (b.type === 'columns') b.cols = ['', ''];
  if (b.type === 'link') { b.text = ''; b.kind = 'web'; }
  return Object.assign(b, extra);
}
/** Starter blocks for each template (neutral examples you write over). */
function pgTemplate(t) {
  const B = pgBlock, T = (type, text, x) => B(type, Object.assign({ text }, x || {}));
  switch (t) {
    case 'portfolio': return [T('h1', 'Your name'), T('p', 'One line about what you do and what you care about.'), T('h2', 'Selected work'), T('h3', 'Project one'), T('p', 'What it was, what you did, and what came of it.'), B('image'),
      T('h3', 'Project two'), T('p', 'What it was, what you did, and what came of it.'), T('h2', 'About'), T('p', 'A short paragraph about you.'), T('h2', 'Contact'), B('list', { items: ['Email', 'Website'] })];
    case 'presentation': return [T('h1', 'Title of the talk'), T('p', 'Subtitle · date'), B('divider'), T('h2', 'The problem'), B('list', { items: ['What is hard today', 'Who it affects'] }), T('h2', 'The idea'), T('p', 'One clear sentence.'),
      T('h2', 'How it works'), B('list', { ordered: true, items: ['First', 'Then', 'Finally'] }), T('h2', 'Next steps'), B('todo', { items: [{ t: 'Agree on the plan', d: false }] })];
    case 'notes': return [T('h1', 'Notes'), T('p', 'Date · people'), T('h2', 'Agenda'), B('list', { items: ['Topic one', 'Topic two'] }), T('h2', 'Notes'), T('p', ''), T('h2', 'Actions'), B('todo', { items: [{ t: 'Who does what, by when', d: false }] })];
    case 'sop': return [T('h1', 'Procedure name'), T('callout', 'Purpose: why this procedure exists and when to use it.', { tone: 'note' }), T('h2', 'Scope'), T('p', 'What this covers, and what it does not.'),
      T('h2', 'Responsibilities'), B('table', { rows: [['Role', 'Responsible for'], ['', '']] }), T('h2', 'Steps'), B('list', { ordered: true, items: ['First step', 'Second step', 'Third step'] }),
      T('callout', 'Check before you finish.', { tone: 'warn' }), T('h2', 'Records'), T('p', 'What is kept, where, and for how long.'), T('h2', 'Revision history'), B('table', { rows: [['Version', 'Date', 'Change'], ['1.0', '', 'First version']] })];
    default: return [B('p')];
  }
}
const pgImgSrc = v => typeof v === 'string' && v.startsWith('data:image/') ? v : (typeof assetSrc === 'function' ? assetSrc(v) : null); // never a web address: no network
const pgPlain = b => b.type === 'columns' ? (b.cols || []).filter(Boolean).join(' · ') : b.type === 'link' ? (b.text || b.url || 'Link') : (PG_TEXT.includes(b.type) ? (b.text || '') : b.type === 'list' ? (b.items || []).join(' · ') : b.type === 'todo' ? (b.items || []).map(i => i.t).join(' · ') : b.type === 'image' ? (b.caption || 'Picture') : b.type === 'table' ? 'Table' : b.type === 'embed' ? 'Embed' : '');

async function renderPageDoc(wrap, d) {
  if (!PG.doc || PG.doc.id !== d.id) { PG.undo = []; PG.redo = []; }
  PG.doc = structuredClone(d); PG.root = wrap;
  wrap.classList.add('pgwrap');
  const st = store.tools;
  if (st) { const [outlines, maps, nodes] = await Promise.all([st.toolDocs('outlines'), st.toolDocs('maps'), st.nodes()]);
    PG.src = { outlines: new Map(outlines.map(o => [o.id, o])), maps: new Map(maps.map(m => [m.id, m])), nodes: new Map(nodes.map(n => [n.id, n])) }; }
  if (SLIDES_TOOL) await refreshBacklinks();
  drawPage();
  if (PG.focusId) pgFocus(PG.focusId, PG.focusAt); else wrap.querySelector('.pgdoctitle').focus();
}
/* #76: where each block is on screen now, to glide from after the next draw */
function pgSeen(wrap, doc) {
  if (PG.seenDoc !== doc) return null;
  const rows = wrap.querySelectorAll('.pglist > .pgrow'); if (!rows.length || rows.length > 300) return null;
  return new Map([...rows].map(r => [r.dataset.id, r.getBoundingClientRect().top]));
}
/* #76: after a redraw, blocks that moved (Alt+Shift+arrows, Move up / down, a block added above) glide from where
   they were (flip, --dur-3, --ease-in-out). A new block only fades in: it never moves, so typing in it never jumps.
   Measured a frame later, after the text fields have grown to fit. Reduced motion: nothing moves or fades. */
function pgFlip(list, seen) {
  if (!seen || !list || typeof motionOK !== 'function' || !motionOK()) return;
  requestAnimationFrame(() => {
    if (!list.isConnected) return;
    const ease = getComputedStyle(document.documentElement).getPropertyValue('--ease-in-out').trim() || 'ease-in-out';
    list.querySelectorAll(':scope > .pgrow').forEach(row => {
      const y0 = seen.get(row.dataset.id);
      if (y0 == null) return row.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur(3), easing: 'ease-out' });
      const dy = y0 - row.getBoundingClientRect().top; if (Math.abs(dy) < .5) return;
      row.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: dur(3), easing: ease });
    });
  });
}
function drawPage() {
  const wrap = PG.root, doc = PG.doc; if (!wrap || !doc) return;
  const keep = $('#toolView').scrollTop, seen = pgSeen(wrap, doc); PG.seenDoc = doc;
  wrap.innerHTML = '';
  const title = h('input', { class: 'tvdoctitle pgdoctitle', value: doc.title || '', placeholder: 'Untitled page', maxLength: 200, 'aria-label': 'Page title' });
  title.addEventListener('focus', () => pgPush()); title.addEventListener('input', () => { doc.title = title.value; pgQueue(); });
  title.addEventListener('keydown', e => { // Enter (or ↓) goes to the body: the first block, or a new text block on a blank page
    if (e.key !== 'Enter' && e.key !== 'ArrowDown') return;
    if (doc.blocks.length) { e.preventDefault(); return pgFocusBlock(0, 'start'); }
    if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); pgAddAt(0, 'p'); } });
  wrap.classList.toggle('pgwide', doc.width === 'wide');
  PG.chromeId = PG.focusId;
  wrap.append(pgRail(), h('button', { class: 'tvback', type: 'button', onclick: () => pgLeave() }, ...il('arrowL', 'All pages')), title,
    h('div', { class: 'pgmeta' }, h('span', { class: 'tvblurb' }, `${plural(doc.blocks.length, 'block')} · “/” for block types` /* #116 */)),
    pgBar(), pgPanel());
  const paper = h('div', { class: 'pgpaper' }); pgPaint(paper, doc.background, doc.texture); wrap.append(paper);
  if (doc.template === 'sop') paper.append(pgProps());
  if (!doc.blocks.length) { paper.append(pgChooser()); $('#toolView').scrollTop = keep; return; }
  PG.nums = pgNoteNums(doc.blocks);
  const list = h('div', { class: 'pglist', role: 'list', 'aria-label': doc.title || 'Page' });
  doc.blocks.forEach((b, i) => list.append(pgRow(b, i)));
  paper.append(list, h('div', { class: 'pgadd' }, h('button', { class: 'btn', type: 'button', onclick: e => pgTypeMenu(e.currentTarget, t => pgAddAt(doc.blocks.length, t)) }, '＋ Add a block')), pgSourcesEl(doc.blocks) || '');
  $('#toolView').scrollTop = keep;
  pgFlip(list, seen);
}
/** SOP fields: version, owner, review date, status. */
function pgProps() {
  const p = PG.doc.props, inp = (k, label, type = 'text', max = 120) => {
    const el = h('input', { class: 'inp', type, value: p[k] || '', maxLength: max, 'aria-label': label });
    el.addEventListener(type === 'date' ? 'change' : 'input', () => { pgTyping(); if (el.value) p[k] = el.value; else delete p[k]; pgQueue(); });
    return h('label', { class: 'dklab' }, label, el);
  };
  const status = h('select', { class: 'inp', 'aria-label': 'Status' }, h('option', { value: '' }, '—'), ...PG_STATUS.map(s => h('option', { value: s, selected: p.status === s }, s[0].toUpperCase() + s.slice(1))));
  status.addEventListener('change', () => pgChange(() => { if (status.value) p.status = status.value; else delete p.status; }));
  const due = p.reviewDate && p.reviewDate < new Date().toISOString().slice(0, 10);
  return h('div', { class: 'pgprops', role: 'group', 'aria-label': 'Procedure details' }, inp('version', 'Version', 'text', 40), inp('owner', 'Owner'), inp('reviewDate', 'Review date', 'date'), h('label', { class: 'dklab' }, 'Status', status),
    due ? h('p', { class: 'pgdue' }, '⚠️ The review date has passed.') : null);
}
function pgChooser() {
  return h('div', { class: 'pgchoose' }, h('h2', {}, 'Start from'),
    h('div', { class: 'pgtpls' }, ...Object.entries(PG_TEMPLATE_INFO).map(([k, [n, d]]) => h('button', { class: 'pgtplcard', type: 'button', onclick: () => {
      pgChange(() => { PG.doc.template = k; PG.doc.blocks = pgTemplate(k); if (k === 'sop') PG.doc.props = { version: '1.0', status: 'draft' }; });
      pgFocusBlock(0, 'end'); } }, h('b', {}, n), h('span', {}, d)))));
}
function pgRow(b, i) {
  const uses = SLIDES_TOOL ? backlinkChip(b.id) : null;
  const row = h('div', { class: 'pgrow pg-' + b.type + (b.type === 'callout' ? ' tone-' + (b.tone || 'note') : '') + (b.id === PG.focusId ? ' cur' : ''), role: 'listitem', 'data-id': b.id },
    h('button', { class: 'pgmore', type: 'button', title: 'Block menu', 'aria-label': `Menu for ${PG_TYPES.find(t => t[0] === b.type)?.[2] || b.type} block`, onclick: e => pgMenu(b, e.currentTarget) }, '⋮⋮'),
    h('div', { class: 'pgbody' }, pgEditor(b), pgRefsEl(b)), uses);
  row.addEventListener('focusout', e => pgKeepCaret(b, row, e.target)); // #27: the + menu puts things where you were typing
  row.addEventListener('focusin', () => { PG.focusId = b.id; if (PG.chromeId !== b.id) pgChrome(); }); // the toolbar and the panel follow the block you are in
  row.addEventListener('keydown', e => { if (e.altKey && e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); pgMove(b, e.key === 'ArrowUp' ? -1 : 1); } });
  return row;
}
const pgGrow = ta => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; };
function pgEditor(b) {
  const doc = PG.doc;
  if (PG_TEXT.includes(b.type)) {
    const ph = { h1: 'Heading 1', h2: 'Heading 2', h3: 'Heading 3', quote: 'Quote', callout: 'Something to notice', sticky: 'A note to yourself or a reader', code: 'Code', p: doc.blocks.length === 1 ? 'Start writing, or type “/” for blocks…' : '' }[b.type];
    const ta = h('textarea', { class: 'pgtext', rows: 1, placeholder: ph, 'aria-label': PG_TYPES.find(t => t[0] === b.type)[2] });
    ta.value = b.text || ''; requestAnimationFrame(() => pgGrow(ta)); if (b.type === 'code') { ta.spellcheck = false; ta.setAttribute('autocapitalize', 'off'); } if (b.align) ta.style.textAlign = b.align;
    ta.addEventListener('input', () => pgTextInput(b, ta));
    ta.addEventListener('keydown', e => pgTextKey(e, b, ta));
    ta.addEventListener('focus', () => { PG.focusId = b.id; });
    if (b.type === 'callout') return h('div', { class: 'pgcallout' }, h('span', { class: 'pgtone', 'aria-hidden': 'true' }, (PG_TONES.find(t => t[0] === (b.tone || 'note')) || PG_TONES[0])[1]), ta, pgUrlChip(b));
    if (b.type === 'sticky') return h('div', { class: 'pgsticky c-' + (b.color || 'yellow') }, ta, pgUrlChip(b));
    const chip = pgUrlChip(b); return chip ? h('div', {}, ta, chip) : ta;
  }
  if (b.type === 'list' || b.type === 'todo') return pgItems(b);
  if (b.type === 'divider') return h('hr', { class: 'pghr' });
  if (b.type === 'image') {
    const src = pgImgSrc(b.src);
    if (!src && !isPicRef(b.src)) return h('div', { class: 'pgimgpick' }, h('button', { class: 'btn', type: 'button', onclick: () => pgPickPicture(b) }, ...il('image', 'Choose a picture…')), h('span', { class: 'tvblurb' }, 'PNG, JPEG, GIF or WebP, kept in this page.'));
    const cap = h('input', { class: 'pgcap', value: b.caption || '', placeholder: 'Caption', maxLength: 300, 'aria-label': 'Caption' });
    cap.addEventListener('input', () => { pgTyping(); if (cap.value) b.caption = cap.value; else delete b.caption; pgQueue(); });
    const alt = h('input', { class: 'pgcap pgalt', value: b.alt || '', placeholder: 'Describe the picture for screen readers', maxLength: 400, 'aria-label': 'Picture description' });
    alt.addEventListener('input', () => { pgTyping(); if (alt.value) b.alt = alt.value; else delete b.alt; pgQueue(); });
    return h('figure', { class: 'pgfig' }, pictureEl(b.src, s => h('img', { src: s, alt: b.alt || '' }), b.alt || b.caption), cap, alt);
  }
  if (b.type === 'table') {
    const rows = b.rows && b.rows.length ? b.rows : (b.rows = [['']]);
    const t = h('table', { class: 'pgtable' }, ...rows.map((r, ri) => h('tr', {}, ...r.map((c, ci) => {
      const inp = h('input', { class: 'pgcell', value: c, maxLength: 1000, 'aria-label': `Row ${ri + 1}, column ${ci + 1}` });
      inp.addEventListener('input', () => { pgTyping(); rows[ri][ci] = inp.value; pgQueue(); });
      inp.addEventListener('focus', () => { PG.focusId = b.id; });
      return h(ri === 0 ? 'th' : 'td', {}, inp); }))));
    return h('div', { class: 'pgtablewrap' }, t);
  }
  if (b.type === 'embed') return pgEmbedEl(b);
  if (b.type === 'columns') {
    const cols = b.cols && b.cols.length >= 2 ? b.cols : (b.cols = ['', '']);
    return h('div', { class: 'pgcols n' + cols.length }, ...cols.map((c, ci) => {
      const ta = h('textarea', { class: 'pgtext pgcoltext', rows: 2, placeholder: `Column ${ci + 1}`, maxLength: 20000, 'aria-label': `Column ${ci + 1} of ${cols.length}` });
      ta.value = c || ''; requestAnimationFrame(() => pgGrow(ta));
      ta.addEventListener('input', () => { pgTyping(); cols[ci] = ta.value; pgGrow(ta); pgQueue(); });
      ta.addEventListener('focus', () => { PG.focusId = b.id; });
      ta.addEventListener('keydown', e => { const mod = e.ctrlKey || e.metaKey, k = (e.key || '').toLowerCase();
        if (mod && (k === 'z' || k === 'y')) { e.preventDefault(); return pgHistory(k === 'y' || e.shiftKey ? 'redo' : 'undo'); }
        if (e.key === 'Escape') { e.preventDefault(); pgSelectBlock(b.id); } });
      return ta; }));
  }
  if (b.type === 'link') return pgLinkEl(b);
  return h('div', {}, b.type);
}

/* --- text blocks: shortcuts and keys --- */
function pgTextInput(b, ta) {
  const v = ta.value;
  if (b.type === 'p') {
    const m = /^(#{1,3}|>|-|\*|1\.|\[ ?\]) /.exec(v);
    if (m) { const rest = v.slice(m[0].length), k = m[1];
      if (k.startsWith('#')) return pgConvert(b, 'h' + k.length, rest);
      if (k === '>') return pgConvert(b, 'quote', rest);
      if (k === '-' || k === '*') return pgConvert(b, 'list', rest);
      if (k === '1.') return pgConvert(b, 'olist', rest);
      return pgConvert(b, 'todo', rest); }
    if (v === '---') return pgConvert(b, 'divider', '');
    if (v === '/') { b.text = '/'; pgQueue(); return pgTypeMenu(ta, t => pgConvert(b, t, ''), () => ta.focus()); }
  }
  if (!PG.typingT) pgPush(); clearTimeout(PG.typingT); PG.typingT = setTimeout(() => { PG.typingT = 0; }, 800);
  b.text = v; pgGrow(ta); pgQueue();
}
function pgConvert(b, type, text) {
  pgPush();
  const nb = pgBlock(type), i = PG.doc.blocks.indexOf(b); nb.id = b.id;
  if (PG_TEXT.includes(nb.type)) nb.text = text; else if (nb.type === 'list') nb.items = [text]; else if (nb.type === 'todo') nb.items = [{ t: text, d: false }];
  if (b.type === 'callout' && nb.type === 'callout') nb.tone = b.tone;
  pgMoveRefs(b, nb); PG.doc.blocks[i] = nb;
  if (nb.type === 'divider' && !PG.doc.blocks[i + 1]) PG.doc.blocks.push(pgBlock('p'));
  pgQueue(); drawPage();
  if (nb.type === 'divider') pgFocusBlock(i + 1, 'start'); else if (nb.type === 'image') pgPickPicture(nb); else if (nb.type === 'embed') pgEmbedPicker(nb); else pgFocus(nb.id, text.length, nb.type === 'list' || nb.type === 'todo' ? 0 : undefined);
}
const pgIdx = b => PG.doc.blocks.indexOf(b);
function pgTextKey(e, b, ta) {
  const blocks = PG.doc.blocks, i = pgIdx(b), mod = e.ctrlKey || e.metaKey, k = (e.key || '').toLowerCase();
  if (mod && (k === 'z' || k === 'y')) { e.preventDefault(); return pgHistory(k === 'y' || e.shiftKey ? 'redo' : 'undo'); }
  if (e.isComposing) return;
  if (e.key === 'Enter' && !e.shiftKey && b.type !== 'sticky' && b.type !== 'code') { // in a sticky note and in code Enter is a new line
    e.preventDefault();
    const at = ta.selectionStart, before = ta.value.slice(0, at), after = ta.value.slice(ta.selectionEnd);
    pgPush(); b.text = before;
    const nb = pgBlock(b.type === 'quote' || b.type === 'callout' ? (after || before ? b.type : 'p') : 'p', { text: after }); if (nb.type === 'callout') nb.tone = b.tone;
    if (!before && !after && b.type !== 'p') { b.type = 'p'; delete b.tone; pgQueue(); drawPage(); return pgFocus(b.id, 0); } // Enter on an empty quote/callout ends it
    if (!before && after) pgMoveRefs(b, nb); // Enter at the very start: the footnotes go with the words
    blocks.splice(i + 1, 0, nb); pgQueue(); drawPage(); return pgFocus(nb.id, 0);
  }
  if (e.key === 'Backspace' && ta.selectionStart === 0 && ta.selectionEnd === 0) {
    if (b.type !== 'p') { e.preventDefault(); return pgChange(() => { b.type = 'p'; delete b.tone; delete b.color; }, b.id, 0); }
    const prev = blocks[i - 1];
    if (prev && PG_TEXT.includes(prev.type)) { e.preventDefault(); const at = (prev.text || '').length; return pgChange(() => { prev.text = (prev.text || '') + ta.value; pgMoveRefs(b, prev); blocks.splice(i, 1); }, prev.id, at); }
    if (!ta.value && blocks.length > 1) { e.preventDefault(); pgChange(() => { blocks.splice(i, 1); }); return pgFocusBlock(Math.max(0, i - 1), 'end'); }
  }
  if (e.key === 'ArrowUp' && ta.selectionStart === 0) { if (i > 0) { e.preventDefault(); pgFocusBlock(i - 1, 'end'); } else { e.preventDefault(); PG.root.querySelector('.pgdoctitle').focus(); } }
  if (e.key === 'ArrowDown' && ta.selectionEnd === ta.value.length && i < blocks.length - 1) { e.preventDefault(); pgFocusBlock(i + 1, 'start'); }
  if (e.key === 'Escape') { e.preventDefault(); pgSelectBlock(b.id); } // Esc leaves the text and keeps the block selected (Del deletes it)
}

/* --- lists and to-dos: one input per item --- */
function pgItems(b) {
  const isTodo = b.type === 'todo', items = b.items && b.items.length ? b.items : (b.items = [isTodo ? { t: '', d: false } : '']);
  const wrap = h('div', { class: 'pgitems' + (b.ordered ? ' ordered' : '') + (isTodo ? ' todo' : '') });
  items.forEach((it, j) => {
    const val = isTodo ? it.t : it;
    const inp = h('input', { class: 'pgitem' + (isTodo && it.d ? ' done' : ''), value: val || '', maxLength: 1000, 'data-i': j, 'aria-label': (isTodo ? 'To-do ' : 'Item ') + (j + 1), placeholder: items.length === 1 ? (isTodo ? 'To-do' : 'List item') : '' });
    const set = v => { if (isTodo) items[j].t = v; else items[j] = v; };
    inp.addEventListener('input', () => { if (pgItemShortcut(b, j, inp)) return; pgTyping(); set(inp.value); pgQueue(); });
    inp.addEventListener('focus', () => { PG.focusId = b.id; });
    inp.addEventListener('keydown', e => pgItemKey(e, b, j, inp));
    const marker = isTodo ? h('input', { type: 'checkbox', class: 'pgcheck', checked: !!it.d, 'aria-label': 'Done', onchange: e => pgChange(() => { items[j].d = e.target.checked; }) })
      : h('span', { class: 'pgbullet', 'aria-hidden': 'true' }, b.ordered ? (j + 1) + '.' : '•');
    wrap.append(h('div', { class: 'pgitemrow' }, marker, inp));
  });
  return wrap;
}
/* #26: shortcuts inside list and to-do items. "/" in an empty item opens the block menu (the picked block takes the
   item's place; the list splits around it). "[ ] " or "[x] " at the start: in a to-do it is just removed ("[x]" ticks
   it); in a bulleted or numbered list that item becomes a to-do. */
function pgItemShortcut(b, j, inp) {
  const items = b.items, isTodo = b.type === 'todo', v = inp.value;
  if (v === '/') {
    if (isTodo) items[j].t = '/'; else items[j] = '/'; pgQueue();
    pgTypeMenu(inp, t => pgSplitItem(b, j, t, ''), () => inp.focus()); return true;
  }
  const m = /^\[( |x|X)?\] /.exec(v); if (!m) return false;
  const rest = v.slice(m[0].length), done = /x/i.test(m[1] || '');
  if (isTodo) { pgChange(() => { items[j] = { t: rest, d: done || !!items[j].d }; }, b.id, 0, j); return true; }
  pgSplitItem(b, j, 'todo', rest, done); return true;
}
function pgSplitItem(b, j, type, text, done) {
  pgPush();
  const blocks = PG.doc.blocks, i = pgIdx(b), before = b.items.slice(0, j), after = b.items.slice(j + 1);
  const nb = pgBlock(type);
  if (PG_TEXT.includes(nb.type)) nb.text = text; else if (nb.type === 'list') nb.items = [text]; else if (nb.type === 'todo') nb.items = [{ t: text, d: !!done }];
  const out = [];
  if (before.length) { b.items = before; out.push(b); } else pgMoveRefs(b, nb);
  out.push(nb);
  if (after.length) { const tail = pgBlock(b.type === 'todo' ? 'todo' : b.ordered ? 'olist' : 'list'); tail.items = after; out.push(tail); }
  blocks.splice(i, 1, ...out);
  const k = blocks.indexOf(nb);
  if (nb.type === 'divider' && !blocks[k + 1]) blocks.push(pgBlock('p'));
  pgQueue(); drawPage();
  if (nb.type === 'divider') pgFocusBlock(k + 1, 'start'); else if (nb.type === 'image') pgPickPicture(nb); else if (nb.type === 'embed') pgEmbedPicker(nb); else pgFocus(nb.id, text.length, nb.type === 'list' || nb.type === 'todo' ? 0 : undefined);
}
function pgItemKey(e, b, j, inp) {
  const blocks = PG.doc.blocks, i = pgIdx(b), items = b.items, isTodo = b.type === 'todo', mod = e.ctrlKey || e.metaKey, k = (e.key || '').toLowerCase();
  const fresh = v => isTodo ? { t: v, d: false } : v, val = x => isTodo ? x.t : x;
  if (mod && (k === 'z' || k === 'y')) { e.preventDefault(); return pgHistory(k === 'y' || e.shiftKey ? 'redo' : 'undo'); }
  if (e.isComposing) return;
  if (e.key === 'Enter' && mod && isTodo) { e.preventDefault(); return pgChange(() => { items[j].d = !items[j].d; }, b.id, null, j); }
  if (e.key === 'Enter') {
    e.preventDefault();
    if (!inp.value && j === items.length - 1) { // Enter on an empty last item leaves the list
      pgPush(); items.pop(); const nb = pgBlock('p'); if (!items.length) pgMoveRefs(b, nb); if (!items.length) blocks.splice(i, 1, nb); else blocks.splice(i + 1, 0, nb); pgQueue(); drawPage(); return pgFocus(nb.id, 0);
    }
    const at = inp.selectionStart; pgPush();
    const before = inp.value.slice(0, at), after = inp.value.slice(inp.selectionEnd);
    if (isTodo) items[j].t = before; else items[j] = before;
    items.splice(j + 1, 0, fresh(after)); pgQueue(); drawPage(); return pgFocus(b.id, 0, j + 1);
  }
  if (e.key === 'Backspace' && inp.selectionStart === 0 && inp.selectionEnd === 0) {
    e.preventDefault();
    if (j === 0) { // the first item: the list becomes text blocks from here
      pgPush(); const nb = pgBlock('p', { text: val(items[0]) || '' }); items.shift(); if (!items.length) pgMoveRefs(b, nb);
      if (!items.length) blocks.splice(i, 1, nb); else blocks.splice(i, 0, nb);
      pgQueue(); drawPage(); return pgFocus(nb.id, 0);
    }
    const prev = val(items[j - 1]) || '', at = prev.length;
    return pgChange(() => { if (isTodo) items[j - 1].t = prev + inp.value; else items[j - 1] = prev + inp.value; items.splice(j, 1); }, b.id, at, j - 1);
  }
  if (e.key === 'ArrowUp') { e.preventDefault(); if (j > 0) pgFocus(b.id, null, j - 1); else if (i > 0) pgFocusBlock(i - 1, 'end'); else PG.root.querySelector('.pgdoctitle').focus(); }
  if (e.key === 'ArrowDown') { e.preventDefault(); if (j < items.length - 1) pgFocus(b.id, null, j + 1); else if (i < blocks.length - 1) pgFocusBlock(i + 1, 'start'); }
}

/* --- focus --- */
function pgFocus(id, at, item) {
  const row = PG.root && PG.root.querySelector(`.pgrow[data-id="${CSS.escape(id)}"]`); if (!row) return;
  let el = item != null ? row.querySelector(`.pgitem[data-i="${item}"]`) : (row.querySelector('.pglinkurl:placeholder-shown') || row.querySelector('.pgtext, .pgitem, .pgcell, .pgcap, .pglinkurl'));
  if (!el) el = row.querySelector('.pgmore');
  el.focus();
  if (el.setSelectionRange && 'value' in el) { const p = at == null ? el.value.length : Math.min(at, el.value.length); try { el.setSelectionRange(p, p); } catch {} }
  PG.focusAt = null;
}
function pgFocusBlock(i, where) {
  const b = PG.doc.blocks[i]; if (!b) return;
  const row = PG.root.querySelector(`.pgrow[data-id="${CSS.escape(b.id)}"]`); if (!row) return;
  const items = row.querySelectorAll('.pgitem');
  if (items.length) return pgFocus(b.id, where === 'start' ? 0 : null, where === 'start' ? 0 : items.length - 1);
  pgFocus(b.id, where === 'start' ? 0 : null);
}

/* --- block menu, type menu, moving --- */
function pgTypeMenu(anchor, pick, onCancel) {
  let chosen = false;
  const pop = popover(anchor, h('div', { class: 'menu pgtypemenu', role: 'menu', 'aria-label': 'Block types' }, h('div', { class: 'mhead' }, 'Add a block'),
    ...PG_TYPES.map(([t, ic, name]) => h('button', { class: 'mitem', role: 'menuitem', type: 'button', onclick: () => { chosen = true; pop.remove(); pick(t); } }, h('span', { class: 'pgic', 'aria-hidden': 'true' }, ic), name))));
  const items = [...pop.querySelectorAll('.mitem')]; items[0] && items[0].focus();
  pop.addEventListener('keydown', e => { const i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); pop.remove(); if (!chosen && onCancel) onCancel(); anchor.focus && anchor.focus(); } });
  return pop;
}
function pgAddAt(pos, type, extra) {
  const nb = pgBlock(type, extra); PG.focusId = nb.id;
  pgChange(() => { PG.doc.blocks.splice(pos, 0, nb); });
  if (nb.type === 'image') return pgPickPicture(nb);
  if (nb.type === 'embed') return pgEmbedPicker(nb);
  pgFocus(nb.id, 0, nb.type === 'list' || nb.type === 'todo' ? 0 : undefined);
}
function pgMenu(b, anchor) {
  const blocks = PG.doc.blocks, i = pgIdx(b), close = () => pop.remove(), item = (label, fn) => h('button', { class: 'mitem', role: 'menuitem', type: 'button', onclick: () => { close(); fn(); } }, label);
  const turn = PG_TEXT.includes(b.type) || b.type === 'list' || b.type === 'todo';
  const pop = popover(anchor, h('div', { class: 'menu pgmenu', role: 'menu' },
    turn ? h('div', { class: 'mhead' }, 'Turn into') : null,
    ...(turn ? [['p', 'Text'], ['h1', 'Heading 1'], ['h2', 'Heading 2'], ['h3', 'Heading 3'], ['list', 'Bulleted list'], ['olist', 'Numbered list'], ['todo', 'To-do list'], ['quote', 'Quote'], ['callout', 'Callout'], ['code', 'Code']]
      .filter(([t]) => !(t === b.type && !(b.type === 'list' && b.ordered)) && !(t === 'olist' && b.type === 'list' && b.ordered)).map(([t, l]) => item(l, () => pgTurn(b, t))) : []),
    b.type === 'callout' ? h('div', { class: 'mhead' }, 'Kind') : null,
    ...(b.type === 'callout' ? PG_TONES.map(([t, ic, l]) => item(`${ic} ${l}`, () => pgChange(() => { b.tone = t; }, b.id))) : []),
    b.type === 'table' ? h('div', { class: 'mhead' }, 'Table') : null,
    ...(b.type === 'table' ? [item('＋ Row', () => pgChange(() => { b.rows.push(b.rows[0].map(() => '')); }, b.id)), item('＋ Column', () => pgChange(() => { b.rows.forEach(r => r.push('')); }, b.id)),
      b.rows.length > 1 ? item('− Last row', () => pgChange(() => { b.rows.pop(); }, b.id)) : null, b.rows[0].length > 1 ? item('− Last column', () => pgChange(() => { b.rows.forEach(r => r.pop()); }, b.id)) : null] : []),
    b.type === 'image' && b.src ? item('🖼 Replace the picture', () => pgPickPicture(b)) : null,
    b.type === 'embed' ? item('↗ Open the source', () => pgOpenEmbed(b)) : null,
    h('div', { class: 'msep' }),
    item('＋ Add a block below', () => setTimeout(() => pgTypeMenu(anchor, t => pgAddAt(pgIdx(b) + 1, t)), 0)),
    i > 0 ? item('↑ Move up', () => pgMove(b, -1)) : null, i < blocks.length - 1 ? item('↓ Move down', () => pgMove(b, 1)) : null,
    item('⧉ Duplicate', () => { const c = structuredClone(b); c.id = uid(); pgChange(() => { blocks.splice(pgIdx(b) + 1, 0, c); }, c.id); }),
    SLIDES_TOOL && b.type !== 'divider' ? item(/^h[123]$/.test(b.type) ? '🎞 Send to Slides (with its section)' : '🎞 Send to Slides', () => pgOpenSend(b)) : null,
    item('🗑 Delete', () => pgDeleteBlock(b))));
  const f = pop.querySelector('.mitem'); f && f.focus();
}
function pgDeleteBlock(b) {
  const blocks = PG.doc.blocks, i = pgIdx(b); if (i < 0) return;
  pgChange(() => { blocks.splice(i, 1); }); toast('Block deleted', 'Undo', () => pgHistory('undo'), 8000);
  if (blocks.length) pgFocusBlock(Math.max(0, i - 1), 'end'); else { PG.focusId = null; pgChrome(); }
}
function pgTurn(b, t) {
  const txt = pgPlain(b);
  if (t === 'list' || t === 'olist' || t === 'todo') {
    const lines = b.type === 'list' ? b.items.slice() : b.type === 'todo' ? b.items.map(x => x.t) : (b.text || '').split('\n');
    return pgChange(() => { const nb = pgBlock(t); nb.id = b.id; nb.items = t === 'todo' ? lines.map(l => ({ t: l, d: false })) : lines; pgMoveRefs(b, nb); PG.doc.blocks[pgIdx(b)] = nb; }, b.id);
  }
  const text = b.type === 'list' || b.type === 'todo' ? (b.type === 'list' ? b.items : b.items.map(x => x.t)).join('\n') : txt;
  pgChange(() => { const nb = pgBlock(t, { text }); nb.id = b.id; pgMoveRefs(b, nb); PG.doc.blocks[pgIdx(b)] = nb; }, b.id);
}
function pgMove(b, dir) {
  const blocks = PG.doc.blocks, i = pgIdx(b), j = i + dir; if (j < 0 || j >= blocks.length) return;
  const at = document.activeElement && document.activeElement.selectionStart;
  pgChange(() => { blocks.splice(i, 1); blocks.splice(j, 0, b); }, b.id, at);
}
function pgPickPicture(b) { choosePicture(src => pgSetPicture(b, src)); }
function pgSetPicture(b, src) { pgChange(() => { const x = PG.doc.blocks.find(y => y.id === b.id); if (x) x.src = src; }, b.id); }

/* --- embeds: live, read-only views of an outline, a map or a board card --- */
function pgEmbedEl(b) {
  const r = b.ref || {}, box = h('div', { class: 'pgembed' });
  let label = '', body = null;
  if (r.tool === 'outline') { const d = PG.src.outlines.get(r.doc);
    if (d) { label = `Outline “${d.title || 'Untitled outline'}”`; const snap = r.part ? olSnapshot(d, r.part) : { type: 'outline', content: { title: d.title || '', items: (n => d.items.slice(0, 200).map((x, i) => ({ text: x.text, depth: x.depth, kind: x.kind, done: x.done, num: n[i] || undefined })))(olNums(d.items)) } };
      if (snap) body = snapshotBody(snap); } }
  else if (r.tool === 'map') { const d = PG.src.maps.get(r.doc);
    if (d) { label = `Map “${d.title || 'Untitled map'}”`; const root = r.part && d.nodes[r.part] ? r.part : (d.rootId && d.nodes[d.rootId] ? d.rootId : Object.keys(d.nodes)[0]); const snap = root && mpSnapshot(d, root);
      if (snap) { const inner = mpSnapshotEl(snap.content, snap.w, snap.h); inner.style.width = snap.w + 'px'; inner.style.height = snap.h + 'px'; body = h('div', { class: 'pgembedmap', style: `height:${snap.h}px` }, inner);
        requestAnimationFrame(() => { const k = Math.min(1, (body.clientWidth || snap.w) / snap.w); inner.style.transform = `scale(${k})`; inner.style.transformOrigin = '0 0'; body.style.height = Math.round(snap.h * k) + 'px'; }); } } }
  else if (r.tool === 'board') { const n = PG.src.nodes.get(r.part);
    if (n && !n.deletedAt) { label = `Card on “${(typeof boardTitle === 'function' && boardTitle(r.doc)) || 'a board'}”`; body = snapshotBody(snapOf(n)); body.classList.add('pgembedcard');
      if (!body.textContent.trim() && !body.querySelector('img, svg, video')) body.append(h('p', { class: 'pgembedempty' }, 'This card is empty — write in it on the board and it shows here.')); } }
  if (!body) { box.classList.add('missing'); box.append(h('p', { class: 'pgembedhead' }, '⧉ Source missing — it was deleted or moved to the Trash.')); return box; }
  box.append(h('div', { class: 'pgembedhead' }, h('span', {}, '⧉ Live from ' + label + ' · read-only'), h('button', { class: 'btn pgembedopen', type: 'button', onclick: () => pgOpenEmbed(b) }, 'Open')), body);
  return box;
}
async function pgOpenEmbed(b) {
  const r = b.ref || {}; if (PG.saveT) await pgSave();
  if (r.tool === 'outline') { await setTool('outline'); OL.focusId = r.part || null; toolDocOpen = r.doc; return renderTool(); }
  if (r.tool === 'map') { await setTool('map'); MP.sel = r.part || null; toolDocOpen = r.doc; return renderTool(); }
  if (r.tool === 'board') { await setTool('board'); const c = S.cards[r.part]; if (c) { goToCard(c); setTimeout(() => select(c.id), 120); } }
}
async function pgEmbedPicker(b) {
  const st = store.tools; if (!st) return;
  const toolSel = h('select', { class: 'inp', 'aria-label': 'Tool' }, h('option', { value: 'outline' }, 'An outline'), h('option', { value: 'map' }, 'A map'), h('option', { value: 'board' }, 'A card on a board'));
  const docSel = h('select', { class: 'inp', 'aria-label': 'Document' }), partSel = h('select', { class: 'inp', 'aria-label': 'Part' });
  const fill = () => {
    docSel.innerHTML = ''; const t = toolSel.value;
    const docs = t === 'outline' ? [...PG.src.outlines.values()].map(d => [d.id, d.title || 'Untitled outline']) : t === 'map' ? [...PG.src.maps.values()].map(d => [d.id, d.title || 'Untitled map'])
      : Object.values(S.cards).filter(c => c.type === 'board' && !c.trashed).map(c => [c.id, c.title || 'Untitled board']).concat(typeof firstSpace === 'function' ? [] : []);
    if (t === 'board') { const seen = new Set(docs.map(d => d[0])); for (const n of PG.src.nodes.values()) if (!n.deletedAt && !seen.has(n.boardId)) { seen.add(n.boardId); docs.push([n.boardId, (typeof boardTitle === 'function' && boardTitle(n.boardId)) || 'A board']); } }
    docs.forEach(([v, l]) => docSel.append(h('option', { value: v }, l)));
    if (!docs.length) docSel.append(h('option', { value: '' }, t === 'board' ? 'No boards with cards yet' : `No ${t}s yet`));
    fillParts();
  };
  const fillParts = () => {
    partSel.innerHTML = ''; const t = toolSel.value, id = docSel.value;
    if (t === 'outline') { const d = PG.src.outlines.get(id); partSel.append(h('option', { value: '' }, 'The whole outline')); if (d) d.items.filter(x => x.depth === 0).slice(0, 200).forEach(x => partSel.append(h('option', { value: x.id }, 'Point: ' + (x.text || '(empty)').slice(0, 60)))); }
    else if (t === 'map') { const d = PG.src.maps.get(id); partSel.append(h('option', { value: '' }, 'The whole map')); if (d) Object.entries(d.nodes).slice(0, 300).forEach(([k, n]) => partSel.append(h('option', { value: k }, 'Branch: ' + (n.text || 'New idea').split('\n')[0].slice(0, 60)))); }
    else { [...PG.src.nodes.values()].filter(n => n.boardId === id && !n.deletedAt && n.type !== 'draw' && S.cards[n.id]).slice(0, 400).forEach(n => { const c = S.cards[n.id]; partSel.append(h('option', { value: n.id }, `${c.type}: ${String(c.title || c.heading || c.text || c.url || '').split('\n')[0].slice(0, 60) || '(empty)'}`)); }); }
  };
  toolSel.addEventListener('change', fill); docSel.addEventListener('change', fillParts); fill();
  const go = h('button', { class: 'btn pri', type: 'button' }, 'Embed');
  const close = modal('Embed from another tool', h('div', { class: 'sendbox' },
    h('p', { style: 'margin-top:0' }, 'Shows it here, live and read-only: when it changes there, this page shows the change. Edit it in its own tool.'),
    h('label', { class: 'dklab' }, 'From', toolSel), h('label', { class: 'dklab' }, 'Which', docSel), h('label', { class: 'dklab' }, 'Part', partSel)),
    [h('button', { class: 'btn', type: 'button', onclick: () => { close(); pgDropEmptyEmbed(b); } }, 'Cancel'), go]);
  go.onclick = async () => {
    const tool = toolSel.value, doc = docSel.value, part = partSel.value; if (!doc || (tool === 'board' && !part)) return toast('Pick something to embed first.');
    close(); const r = { tool, doc }; if (part) r.part = part;
    pgChange(() => { const x = PG.doc.blocks.find(y => y.id === b.id); if (x) x.ref = r; }, b.id);
    await st.putLink({ id: 'ln-' + uid(), from: Object.assign({ tool, doc }, part ? { part } : {}), to: { tool: 'page', doc: PG.doc.id, part: b.id }, mode: 'embed', at: Date.now() });
  };
  setTimeout(() => toolSel.focus(), 0);
}
/** An embed block that never got a source is not kept. */
function pgDropEmptyEmbed(b) { const x = PG.doc.blocks.find(y => y.id === b.id); if (x && x.type === 'embed' && !x.ref) { PG.doc.blocks.splice(PG.doc.blocks.indexOf(x), 1); pgQueue(); drawPage(); } }

/* --- undo, saving --- */
function pgPush() { PG.undo.push(JSON.stringify(PG.doc)); if (PG.undo.length > 120) PG.undo.shift(); PG.redo.length = 0; }
function pgTyping() { if (!PG.typingT) pgPush(); clearTimeout(PG.typingT); PG.typingT = setTimeout(() => { PG.typingT = 0; }, 800); }
function pgChange(fn, focusId, at, item) { pgPush(); fn(); pgQueue(); drawPage(); if (focusId) pgFocus(focusId, at, item); }
function pgQueue() { clearTimeout(PG.saveT); PG.saveT = setTimeout(pgSave, 400); }
const pgOut = doc => (doc.blocks.some(b => b.type === 'embed' && !b.ref) ? { ...doc, blocks: doc.blocks.filter(b => b.type !== 'embed' || b.ref) } : doc);
async function pgSave() {
  clearTimeout(PG.saveT); PG.saveT = 0; const st = store.tools; if (!st || !PG.doc) return;
  // an embed without a source can't be stored (the validator drops it), so keep it out of what is saved
  const out = pgOut(PG.doc);
  const n = await putOpenDoc('pages', out, 'page'); if (!n || PG.doc.id !== n.id) return;
  PG.doc.rev = n.rev; PG.doc.updatedAt = n.updatedAt;
}
function pgHistory(which) {
  const from = which === 'undo' ? PG.undo : PG.redo, to = which === 'undo' ? PG.redo : PG.undo, prev = from.pop(); if (!prev) return;
  clearTimeout(PG.typingT); PG.typingT = 0;
  to.push(JSON.stringify(PG.doc)); PG.doc = { ...JSON.parse(prev), rev: PG.doc.rev }; pgQueue(); const f = PG.focusId; drawPage(); if (f) pgFocus(f);
}
async function pgLeave() { if (PG.saveT) await pgSave(); PG.root = null; PG.focusId = null; toolDocOpen = null; renderTool(); }

/* --- the static picture of blocks (slide copies; read-only) --- */
function pgStaticEl(blocks) {
  const el = h('div', { class: 'pgstatic' }), notes = [];
  for (const b of Array.isArray(blocks) ? blocks : []) {
    if (!b || typeof b !== 'object') continue;
    const was = el.lastElementChild, t = typeof b.text === 'string' ? b.text : '';
    const al = b.align === 'center' || b.align === 'right' ? { style: 'text-align:' + b.align } : {};
    if (['h1', 'h2', 'h3'].includes(b.type)) el.append(h(b.type, al, t));
    else if (b.type === 'p') el.append(h('p', al, t));
    else if (b.type === 'quote') el.append(h('blockquote', {}, t));
    else if (b.type === 'callout') el.append(h('div', { class: 'pgscall tone-' + (['note', 'tip', 'warn'].includes(b.tone) ? b.tone : 'note') }, (PG_TONES.find(x => x[0] === b.tone) || PG_TONES[0])[1] + ' ' + t));
    else if (b.type === 'list') el.append(h(b.ordered ? 'ol' : 'ul', {}, ...(Array.isArray(b.items) ? b.items : []).filter(s => typeof s === 'string').map(s => h('li', {}, s))));
    else if (b.type === 'todo') el.append(h('ul', { class: 'pgstodo' }, ...(Array.isArray(b.items) ? b.items : []).filter(i => i && typeof i === 'object').map(i => h('li', { class: i.d ? 'done' : '' }, (i.d ? '☑ ' : '☐ ') + (typeof i.t === 'string' ? i.t : '')))));
    else if (b.type === 'divider') el.append(h('hr'));
    else if (b.type === 'image') { const alt = typeof b.alt === 'string' ? b.alt : ''; el.append(h('figure', {}, b.src ? slidePicture(b.src, alt) : h('div', { class: 'dkmiss' }, 'Picture'), typeof b.caption === 'string' && b.caption ? h('figcaption', {}, b.caption) : null)); }
    else if (b.type === 'table') el.append(h('table', {}, ...(Array.isArray(b.rows) ? b.rows : []).filter(Array.isArray).map((r, ri) => h('tr', {}, ...r.map(c => h(ri === 0 ? 'th' : 'td', {}, typeof c === 'string' ? c : ''))))));
    else if (b.type === 'note') el.append(h('p', { class: 'pgsnote' }, t));
    else if (b.type === 'sticky') el.append(h('div', { class: 'pgssticky c-' + (STICKY_UI.some(x => x[0] === b.color) ? b.color : 'yellow') }, t));
    else if (b.type === 'columns') el.append(h('div', { class: 'pgscols' }, ...(Array.isArray(b.cols) ? b.cols : []).slice(0, 3).map(c => h('p', {}, typeof c === 'string' ? c : ''))));
    else if (b.type === 'link') el.append(h('p', { class: 'pgslink' }, '🔗 ' + (t || (typeof b.url === 'string' ? b.url : 'Link'))));
    else if (b.type === 'code') el.append(h('pre', { class: 'pgscode' }, t));
    if (el.lastElementChild !== was) pgStaticNums(el.lastElementChild, b.notes, notes);
  }
  if (notes.length) el.append(h('div', { class: 'pgssrc' }, h('b', {}, 'Sources'), h('ol', {}, ...notes.map(n => h('li', {}, n))))); // #28
  return el;
}

/* --- Send to Slides: a block (a heading with its section) becomes one slide item --- */
/** The block, or a heading and the blocks under it until the next heading of the same level or higher. */
function pgSection(blocks, id) {
  const i = blocks.findIndex(b => b.id === id); if (i < 0) return null;
  const lvl = t => /^h[123]$/.test(t) ? +t[1] : 9, L = lvl(blocks[i].type); let j = i + 1;
  if (L < 9) while (j < blocks.length && lvl(blocks[j].type) > L) j++;
  return blocks.slice(i, j);
}
function pgSnapshot(doc, id) {
  const sec = doc && pgSection(doc.blocks, id); if (!sec) return null;
  const out = sec.slice(0, 16).map(b => { const notes = pgNotesOf(b).map(({ text, url }) => (url ? { text, url } : { text })), own = notes.length ? { notes } : {};
    if (b.type === 'embed') return { type: 'note', text: '⧉ Embedded from another tool', ...own }; const c = structuredClone(b); delete c.id; delete c.notes; delete c.mentions; return Object.assign(c, own); }); // a copy without footnotes is the same as before #28
  const est = out.reduce((a, b) => a + ({ h1: 64, h2: 52, h3: 44, divider: 30, image: 300, table: 40 * ((b.rows || []).length || 1) }[b.type] || 0) + (b.type === 'list' || b.type === 'todo' ? 34 * (b.items || []).length + 10 : PG_TEXT.includes(b.type) || b.type === 'note' ? 34 * Math.max(1, Math.ceil(String(b.text || '').length / 60), b.type === 'code' ? b.text.split('\n').length : 1) : 0), 40) + pgSourcesHeight(out);
  return { type: 'page', w: 760, h: Math.min(1000, est), content: { title: doc.title || '', blocks: out } };
}
function pgRev(snap) { const s = JSON.stringify(snap ? snap.content.blocks : null); let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; } return x; }
async function pgOpenSend(b) {
  const st = store.tools; if (!st) return;
  if (PG.saveT) await pgSave();
  const sec = pgSection(PG.doc.blocks, b.id), decks = (await st.toolDocs('decks')).sort((a, c) => (c.updatedAt || 0) - (a.updatedAt || 0));
  const pick = h('select', { class: 'inp', 'aria-label': 'Deck' }, h('option', { value: '' }, '＋ A new deck'), ...decks.map((d, i) => h('option', { value: d.id, selected: i === 0 }, `${d.title || 'Untitled deck'} (${plural(d.slides.length, 'slide')})`)));
  const newName = h('input', { class: 'inp', value: `${PG.doc.title || 'Page'} — slides`, maxLength: 200, 'aria-label': 'Name of the new deck' });
  const nameRow = h('label', { class: 'dklab' }, 'New deck name', newName); nameRow.hidden = !!pick.value;
  pick.addEventListener('change', () => { nameRow.hidden = !!pick.value; });
  const title = h('input', { class: 'inp', value: pgPlain(b).split('\n')[0].slice(0, 200), maxLength: 200, 'aria-label': 'Slide title' });
  const go = h('button', { class: 'btn pri', type: 'button' }, il('slides', 'Send'));
  const close = modal('Send to Slides', h('div', { class: 'sendbox' },
    h('p', { style: 'margin-top:0' }, `${sec.length > 1 ? `This heading and the ${plural(sec.length - 1, 'block')} under it become` : 'This block becomes'} one new slide at the end of the deck. The slide keeps a copy: when you change ${sec.length > 1 ? 'them' : 'it'} here, it says “Source changed” until you update it.`),
    sec.length > 16 ? h('p', { class: 'warn' }, `A slide has room for the first 16 of these ${sec.length} blocks. Send smaller parts for the rest; your page keeps everything.`) : null,
    h('label', { class: 'dklab' }, 'Deck', pick), nameRow, h('label', { class: 'dklab' }, 'Slide title', title)),
    [h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), go]);
  go.onclick = async () => { go.disabled = true; const r = await pgSendToSlides(b.id, { deckId: pick.value, deckTitle: newName.value, title: title.value }); close();
    if (r) { drawPage(); toast(`Sent to “${r.deck.title || 'Untitled deck'}” as slide ${r.index + 1}`, 'Open', () => openDeckAt(r.deck.id, r.index), 8000); } };
  setTimeout(() => go.focus(), 0);
}
async function pgSendToSlides(blockId, { deckId = '', deckTitle = '', title = '' } = {}) {
  const st = store.tools, snap = pgSnapshot(PG.doc, blockId); if (!st || !snap) return null;
  let deck = deckId ? await st.toolDoc('decks', deckId) : null;
  if (!deck || deck.deletedAt) deck = { id: uid(), title: deckTitle || `${PG.doc.title || 'Page'} — slides`, spaceId: null, tags: [], size: '16:9', frozen: false, slides: [] };
  const [CW, CH] = DECK_PX[deck.size] || DECK_PX['16:9'], w = Math.min(snap.w, CW - 120), hh = Math.min(snap.h, CH - 120), now = Date.now(), iid = uid();
  const item = { id: iid, x: Math.round((CW - w) / 2), y: Math.round((CH - hh) / 2), w, h: hh, ref: { tool: 'page', doc: PG.doc.id, part: blockId, snapshot: snap, srcRev: pgRev(snap), takenAt: now } };
  deck.slides = [...deck.slides, { id: uid(), title: title.slice(0, 200), items: [item] }];
  const saved = await st.putToolDoc('decks', deck); if (!saved) { toast('The slide could not be made.'); return null; }
  await st.putLink({ id: 'ln-' + uid(), from: { tool: 'page', doc: PG.doc.id, part: blockId }, to: { tool: 'slides', doc: saved.id, part: iid }, mode: 'send', at: now });
  await refreshBacklinks();
  return { deck: saved, index: saved.slides.length - 1 };
}

/* --- Make a Page from a board (a copy; each block remembers its card) --- */
async function pageFromBoard() {
  const st = store.tools; if (!st) return;
  await saveNow(); await saveChain;
  const blocks = [], from = [], B = pgBlock;
  let branch = null; // connected ideas under a card become one list
  for (const x of docBlocks(cur, false)) {
    if (x.h) { branch = null; if (x.h > 1) blocks.push(B(x.h === 2 ? 'h2' : 'h3', { text: x.text || '' })); continue; }
    const first = blocks.length;
    if (x.lvl && (x.card === 'note' || x.card === 'shape') && !x.titled) {
      const line = ' '.repeat(Math.max(0, x.lvl - 1)) + (x.via ? x.via + ': ' : '') + [x.head, x.rest].filter(Boolean).join(' — ');
      if (branch) branch.items.push(line); else { branch = B('list', { items: [line] }); blocks.push(branch); }
      from.push([x.id, branch.id]); continue;
    }
    branch = null;
    if (x.card === 'note' || x.card === 'shape') { if (x.titled) { blocks.push(B('h3', { text: x.head || '' })); if (x.rest) blocks.push(B('p', { text: x.rest })); } else blocks.push(B('p', { text: [x.head, x.rest].filter(Boolean).join('\n') })); }
    else if (x.card === 'link') { blocks.push(B('p', { text: [x.kicker, x.head, x.desc].filter(Boolean).join('\n'), url: safeUrl(x.url) || undefined })); if (x.rest) blocks.push(B('p', { text: x.rest })); }
    else if (x.card === 'todo') { blocks.push(B('h3', { text: x.head || 'To-do list' })); if ((x.items || []).length) blocks.push(B('todo', { items: x.items.map(i => ({ t: i.t || '', d: !!i.d })) })); }
    else if (x.card === 'image') { const b = B('image'); if (typeof x.img === 'string' && x.img.startsWith('data:image/')) b.src = x.img; if (x.head) b.caption = x.head.slice(0, 300); if (b.src || b.caption) blocks.push(b); }
    else if (x.card === 'board') blocks.push(B('p', { text: x.head || '' }));
    if (blocks.length > first) from.push([x.id, blocks[first].id]);
  }
  for (const b of blocks) if (b.url === undefined) delete b.url;
  if (!blocks.length) blocks.push(B('p'));
  const d = await st.putToolDoc('pages', { id: uid(), title: boardTitle(cur), spaceId: null, tags: [], template: 'blank', props: {}, blocks });
  if (!d) return toast('The page could not be made.');
  const now = Date.now(), seen = new Set();
  for (const [cid, bid] of from) { if (seen.has(cid)) continue; seen.add(cid); await st.putLink({ id: 'ln-' + uid(), from: { tool: 'board', doc: cur, part: cid }, to: { tool: 'page', doc: d.id, part: bid }, mode: 'copy', at: now }); }
  PG.focusId = null; await setTool('page'); toolDocOpen = d.id; await renderTool();
  toast(`Made a page from “${boardTitle(cur)}” — the board is unchanged.`);
}

$('#makePageBtn').addEventListener('click', () => { $('#moreMenu').hidden = true; if (!store.tools) return toast('Pages aren’t available here yet.'); pageFromBoard(); });
