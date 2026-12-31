// Ideaspace — the Outline tool (step 2.6): drafts, schedules, to-dos and notes as a flat list of lines with a depth.
// Keys from the parked outline view: Enter, Tab / Shift+Tab, "[ ] " for a to-do, #word tags. Points can be sent to
// Slides (a slide item that refers to the point and the lines under it, with a stored copy).
// Loaded as a classic script after slides.js. Text only ever goes into textContent / values.
const OL = { doc: null, undo: [], redo: [], saveT: 0, root: null, typingT: 0, focusId: null, focusAt: null };
const olClosedKey = id => 'ideaspace.ol.closed.' + id;
const olClosed = () => { try { return new Set(JSON.parse(localStorage.getItem(olClosedKey(OL.doc.id)) || '[]')); } catch { return new Set(); } };
const olSetClosed = s => { try { localStorage.setItem(olClosedKey(OL.doc.id), JSON.stringify([...s])); } catch {} };
const olTags = text => [...new Set((String(text).match(/(^|\s)#([\p{L}\p{N}_-]{1,40})/gu) || []).map(t => t.trim().slice(1).toLowerCase()))].slice(0, 20);
/** The point at i and every line under it (deeper, until the next line at its depth or above). */
function olSubtree(items, i) { const d = items[i].depth; let j = i + 1; while (j < items.length && items[j].depth > d) j++; return [i, j]; }
/** #125: the number each numbered line shows (0 = not numbered): counted among its neighbours at the same depth. */
function olNums(items) { const at = []; return items.map(x => { at.length = Math.min(at.length, x.depth + 1); return at[x.depth] = x.num && x.kind === 'text' ? (at[x.depth] || 0) + 1 : 0; }); }
/* #125: what a line can be. "text" is a bullet, as before; a number is a text line with `num`; headings 2 and 3 have a `level`. */
const OL_KINDS = [['text', 'Bullet'], ['num', 'Numbered'], ['todo', 'To-do'], ['heading', 'Heading 1'], ['heading2', 'Heading 2'], ['heading3', 'Heading 3']];
const olKindOf = it => it.kind === 'heading' ? 'heading' + (it.level || '') : it.kind === 'text' && it.num ? 'num' : it.kind;
function olSetKind(it, k) {
  const m = /^heading([23])?$/.exec(k); it.kind = m ? 'heading' : k === 'num' ? 'text' : k;
  if (m && m[1]) it.level = +m[1]; else delete it.level;
  if (k === 'num') it.num = true; else delete it.num;
  if (k === 'todo') it.done = !!it.done; else delete it.done;
}
const olHasKids = (items, i) => i + 1 < items.length && items[i + 1].depth > items[i].depth;

async function renderOutlineDoc(wrap, d) {
  if (!OL.doc || OL.doc.id !== d.id) { OL.undo = []; OL.redo = []; }
  OL.doc = structuredClone(d); OL.root = wrap; OL.filter = null; OL.keep = null;
  wrap.classList.add('olwrap');
  if (SLIDES_TOOL) await refreshBacklinks();
  drawOutline();
  const first = wrap.querySelector('.oltext');
  if (OL.focusId) olFocus(OL.focusId, OL.focusAt); else if (!d.title) wrap.querySelector('.oldoctitle').focus(); else if (first) first.focus();
}
/* #75: where each line is on screen now (its row's top, its text's left), to glide from after the next draw */
function olSeen(wrap, doc) {
  if (OL.seenDoc !== doc) return null;
  const rows = wrap.querySelectorAll('.ollist > .olrow'); if (!rows.length || rows.length > 300) return null;
  const out = new Map(); rows.forEach(r => { const t = r.querySelector('.oltext'); out.set(r.dataset.id, { x: (t || r).getBoundingClientRect().left, y: r.getBoundingClientRect().top }); });
  return out;
}
/* #75: after a redraw, lines that moved glide from where they were (flip): moving a line up or down, the lines below
   a folded or unfolded section, a new line pushing the rest down (--dur-3, --ease-in-out). Indenting only slides the
   line sideways (--dur-2). Lines that appear (unfolding, a new line) open downwards from their top edge and fade in;
   they never move, so typing in a new line never jumps. Measured a frame later, after each line has grown to fit its
   text. Reduced motion: nothing moves. */
function olFlip(list, seen) {
  if (!seen || typeof motionOK !== 'function' || !motionOK()) return;
  requestAnimationFrame(() => {
    if (!list.isConnected) return;
    const ease = getComputedStyle(document.documentElement).getPropertyValue('--ease-in-out').trim() || 'ease-in-out';
    list.querySelectorAll(':scope > .olrow').forEach(row => {
      const o = seen.get(row.dataset.id), t = row.querySelector('.oltext'), x = (t || row).getBoundingClientRect().left, y = row.getBoundingClientRect().top;
      if (!o) return row.animate([{ opacity: 0, clipPath: 'inset(0 0 100% 0)' }, { opacity: 1, clipPath: 'inset(0 0 0 0)' }], { duration: dur(3), easing: ease });
      const dx = o.x - x, dy = o.y - y; if (Math.abs(dx) < .5 && Math.abs(dy) < .5) return;
      row.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: Math.abs(dy) < .5 ? dur(2) : dur(3), easing: ease });
    });
  });
}
function drawOutline() {
  const wrap = OL.root, doc = OL.doc; if (!wrap || !doc) return;
  const keep = $('#toolView').scrollTop, barX = (wrap.querySelector('.olbar') || {}).scrollLeft || 0, seen = olSeen(wrap, doc); OL.seenDoc = doc;
  wrap.innerHTML = '';
  const title = h('input', { class: 'tvdoctitle oldoctitle', value: doc.title || '', placeholder: 'Untitled outline', maxLength: 200, 'aria-label': 'Outline title' });
  title.addEventListener('focus', () => olPush()); title.addEventListener('input', () => { doc.title = title.value; olQueue(); });
  title.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); if (!doc.items.length) olInsert(0, { depth: 0 }); else olFocus(doc.items[0].id, 0); } });
  const done = doc.items.filter(i => i.kind === 'todo'), nDone = done.filter(i => i.done).length;
  wrap.append(h('button', { class: 'tvback', type: 'button', onclick: () => olLeave() }, ...il('arrowL', 'All outlines')), title,
    h('p', { class: 'tvblurb olkeys' }, `${plural(doc.items.length, 'line')}${done.length ? ` · ${nDone} of ${done.length} done` : ''} · Tab indents` /* #116 */));
  wrap.append(olBar()); if (OL.filter) wrap.append(olFilterNote());
  const closed = olClosed(), list = h('div', { class: 'ollist', role: 'tree', 'aria-label': doc.title || 'Outline' });
  const nums = olNums(doc.items), shown = olShown();
  let hideBelow = Infinity;
  if (shown) doc.items.forEach((it, i) => { if (shown.has(i)) { const row = olRow(it, i, false, false, nums[i]); if (!shown.get(i)) row.classList.add('ctx'); list.append(row); } });
  else doc.items.forEach((it, i) => {
    if (it.depth > hideBelow) return; hideBelow = Infinity;
    const kids = olHasKids(doc.items, i), isClosed = kids && closed.has(it.id);
    if (isClosed) hideBelow = it.depth;
    list.append(olRow(it, i, kids, isClosed, nums[i]));
  });
  if (!doc.items.length) list.append(h('p', { class: 'tvblurb' }, 'Empty. Press Enter in the title, or the button below, to start writing.'));
  wrap.append(list, h('button', { class: 'btn', type: 'button', style: 'margin-top:16px', onclick: () => olInsert(doc.items.length, { depth: 0 }) }, '＋ New line'));
  $('#toolView').scrollTop = keep; wrap.querySelector('.olbar').scrollLeft = barX;
  olFlip(list, seen);
}
function olRow(it, i, kids, isClosed, num) {
  const doc = OL.doc;
  const ta = h('textarea', { class: 'oltext', rows: 1, 'aria-label': it.kind === 'todo' ? 'To-do' : it.kind === 'heading' ? 'Heading' : 'Line', placeholder: i === 0 && doc.items.length === 1 ? 'Start writing…' : '' });
  ta.value = it.text || '';
  const grow = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; };
  requestAnimationFrame(grow);
  ta.addEventListener('input', () => {
    const m = /^(\[( |x|X)?\]|#{1,3}|1\.|-) /.exec(ta.value);
    if (m && it.kind === 'text') { olPush(); ta.value = ta.value.slice(m[0].length); if (m[1][0] === '#') olSetKind(it, 'heading' + (m[1].length > 1 ? m[1].length : '')); else if (m[1] === '1.') olSetKind(it, 'num'); else if (m[1] === '-') olSetKind(it, 'text'); else { olSetKind(it, 'todo'); it.done = !!(m[2] && m[2].trim()); } it.text = ta.value; olQueue(); OL.focusId = it.id; OL.focusAt = 0; return drawOutline(), olFocus(it.id, 0); }
    if (!OL.typingT) olPush(); clearTimeout(OL.typingT); OL.typingT = setTimeout(() => { OL.typingT = 0; }, 800);
    it.text = ta.value; const t = olTags(it.text); if (t.length) it.tags = t; else delete it.tags;
    grow(); olQueue();
  });
  ta.addEventListener('keydown', e => olKey(e, it, ta));
  ta.addEventListener('focus', () => { OL.focusId = it.id; });
  const marker = it.kind === 'todo'
    ? h('input', { type: 'checkbox', class: 'olcheck', checked: !!it.done, 'aria-label': 'Done', onchange: e => olChange(() => { it.done = e.target.checked; }) })
    : h('span', { class: 'olbullet' + (num ? ' olnum' : ''), 'aria-hidden': num ? null : 'true' }, it.kind === 'heading' ? '' : num ? num + '.' : '•');
  const uses = SLIDES_TOOL ? backlinkChip(it.id) : null;
  const row = h('div', { class: 'olrow ol-' + it.kind + (it.level ? ' lv' + it.level : '') + (it.done ? ' done' : '') + (it.id === OL.focusId ? ' cur' : ''), role: 'treeitem', 'aria-level': it.depth + 1, 'data-id': it.id, style: `--d:${it.depth}` },
    kids ? h('button', { class: 'oltog', type: 'button', 'aria-expanded': String(!isClosed), title: isClosed ? 'Show the lines under it' : 'Hide the lines under it', 'aria-label': isClosed ? 'Show the lines under it' : 'Hide the lines under it', onclick: () => { const s = olClosed(); isClosed ? s.delete(it.id) : s.add(it.id); olSetClosed(s); drawOutline(); const tg = OL.root.querySelector(`.olrow[data-id="${CSS.escape(it.id)}"] .oltog`); if (tg) tg.focus(); } }, lic(isClosed ? 'chevR' : 'chevD')) : h('span', { class: 'oltog' }),
    marker, ta,
    it.due ? h('span', { class: 'oldue', title: 'Due' }, new Date(it.due + 'T00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' })) : null,
    ...(it.tags || []).slice(0, 4).map(t => h('span', { class: 'otag' }, '#' + t)),
    isClosed ? h('span', { class: 'ocount' }, String(olSubtree(doc.items, i)[1] - i - 1)) : null,
    uses,
    h('button', { class: 'olmore', type: 'button', title: 'More', 'aria-label': 'More for this line', onclick: e => olMenu(it, e.currentTarget) }, '⋯'));
  row.addEventListener('focusin', () => { OL.focusId = it.id; if (OL.barId !== it.id) olBarRefresh(); }); // the toolbar follows the line you are in
  return row;
}
function olFocus(id, at) {
  const ta = OL.root && OL.root.querySelector(`.olrow[data-id="${CSS.escape(id)}"] .oltext`); if (!ta) return;
  ta.focus(); const p = at == null ? ta.value.length : Math.min(at, ta.value.length); ta.setSelectionRange(p, p); OL.focusAt = null;
}
const olIdx = it => OL.doc.items.indexOf(it);
function olKey(e, it, ta) {
  const items = OL.doc.items, i = olIdx(it), mod = e.ctrlKey || e.metaKey, k = (e.key || '').toLowerCase();
  if (mod && (k === 'z' || k === 'y')) { e.preventDefault(); return olHistory(k === 'y' || e.shiftKey ? 'redo' : 'undo'); }
  if (e.isComposing) return;
  if (e.key === 'Enter' && mod && it.kind === 'todo') { e.preventDefault(); return olChange(() => { it.done = !it.done; }, it.id); }
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    const at = ta.selectionStart, before = ta.value.slice(0, at), after = ta.value.slice(ta.selectionEnd);
    const closed = olClosed(), kidsOpen = olHasKids(items, i) && !closed.has(it.id);
    olPush(); it.text = before;
    const pos = kidsOpen ? i + 1 : olSubtree(items, i)[1];
    return olInsert(pos, { depth: kidsOpen ? it.depth + 1 : it.depth, kind: it.kind === 'todo' ? 'todo' : 'text', num: it.kind === 'text' && it.num, text: after }, true);
  }
  if (e.key === 'Tab') { e.preventDefault(); return olIndent(it, e.shiftKey ? -1 : 1); }
  if (e.key === 'Backspace' && ta.selectionStart === 0 && ta.selectionEnd === 0) {
    if (it.kind !== 'text' || it.num) { e.preventDefault(); return olChange(() => olSetKind(it, 'text'), it.id, 0); }
    if (OL.filter && i > 0 && !OL.root.querySelector(`.olrow[data-id="${CSS.escape(items[i - 1].id)}"]`)) { e.preventDefault(); return; } // the line above is filtered out: nothing to join with
    if (it.depth > 0 && !ta.value) { e.preventDefault(); return olIndent(it, -1); }
    if (i > 0) { e.preventDefault(); const prev = items[i - 1], at = (prev.text || '').length;
      return olChange(() => { prev.text = (prev.text || '') + ta.value; items.splice(i, 1); for (let j = i; j < items.length && items[j].depth > it.depth; j++) items[j].depth--; olFix(); }, prev.id, at); }
  }
  if (e.altKey && e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); return olMove(it, e.key === 'ArrowUp' ? -1 : 1); }
  const barKey = e.altKey && e.shiftKey && !mod && { KeyD: 'due', KeyF: 'filter', KeyC: 'collapse', KeyE: 'expand', Delete: 'trash' }[e.code]; // #125
  if (barKey) { e.preventDefault(); const b = OL.root.querySelector('.olbar .olb-' + barKey); if (b.disabled) toast(b.title + '.'); else b.click(); return; }
  const rows = [...OL.root.querySelectorAll('.oltext')], r = rows.indexOf(ta);
  if (e.key === 'ArrowDown' && ta.selectionStart === ta.value.length && rows[r + 1]) { e.preventDefault(); rows[r + 1].focus(); rows[r + 1].setSelectionRange(0, 0); }
  if (e.key === 'ArrowUp' && ta.selectionStart === 0) { e.preventDefault(); if (rows[r - 1]) { rows[r - 1].focus(); const n = rows[r - 1].value.length; rows[r - 1].setSelectionRange(n, n); } else OL.root.querySelector('.oldoctitle').focus(); }
  if (e.key === 'Escape') { e.preventDefault(); ta.blur(); }
}
/** Keep the tree well formed: each line at most one deeper than the line above. */
function olFix() { let prev = -1; for (const x of OL.doc.items) { x.depth = Math.max(0, Math.min(x.depth, prev + 1)); prev = x.depth; } }
function olInsert(pos, { depth = 0, kind = 'text', num = false, text = '' } = {}, pushed = false) {
  if (!pushed) olPush();
  const it = { id: uid(), text, depth, kind }; if (kind === 'todo') it.done = false; if (num) it.num = true; OL.keep = it.id;
  OL.doc.items.splice(pos, 0, it); olFix(); olQueue(); drawOutline(); olFocus(it.id, 0);
}
function olIndent(it, dir) {
  const items = OL.doc.items, i = olIdx(it), [a, b] = olSubtree(items, i);
  if (dir > 0 && (i === 0 || items[i - 1].depth < it.depth)) return; // nothing above at this depth to nest under
  if (dir < 0 && it.depth === 0) return;
  const at = (OL.root.querySelector(`.olrow[data-id="${CSS.escape(it.id)}"] .oltext`) || {}).selectionStart;
  olChange(() => { for (let j = a; j < b; j++) items[j].depth += dir; olFix(); }, it.id, at);
}
function olMove(it, dir) {
  if (OL.filter) return toast('Show all lines first, then move.');
  const items = OL.doc.items, i = olIdx(it), [a, b] = olSubtree(items, i);
  if (dir < 0) { let p = a - 1; while (p >= 0 && items[p].depth > it.depth) p--; if (p < 0 || items[p].depth < it.depth) return;
    olChange(() => { const block = items.splice(a, b - a); items.splice(p, 0, ...block); }, it.id); }
  else { if (b >= items.length || items[b].depth < it.depth) return; const [, nb] = olSubtree(items, b);
    olChange(() => { const block = items.splice(a, b - a); items.splice(nb - (b - a), 0, ...block); }, it.id); }
}
function olMenu(it, anchor) {
  const due = h('input', { type: 'date', class: 'inp', value: it.due || '', 'aria-label': 'Due date' });
  due.addEventListener('change', () => { pop.remove(); olChange(() => { if (due.value) it.due = due.value; else delete it.due; }, it.id); });
  const pop = popover(anchor, h('div', { class: 'menu olmenu', role: 'menu' },
    ...OL_KINDS.map(([k, l]) => h('button', { class: 'mitem' + (olKindOf(it) === k ? ' on' : ''), role: 'menuitemradio', 'aria-checked': String(olKindOf(it) === k), onclick: () => { pop.remove(); olChange(() => olSetKind(it, k), it.id); } }, l)),
    h('label', { class: 'dklab', style: 'padding:6px 12px' }, 'Due', due),
    SLIDES_TOOL ? h('button', { class: 'mitem', role: 'menuitem', onclick: () => { pop.remove(); olOpenSend(it); } }, il('slides', 'Send to Slides')) : null,
    h('button', { class: 'mitem', role: 'menuitem', onclick: () => { pop.remove(); olDelete(it); } }, il('trash', 'Delete (with the lines under it)'))));
  const f = pop.querySelector('.mitem'); f && f.focus();
}

function olDelete(it) {
  const items = OL.doc.items, i = olIdx(it); if (i < 0) return; const [a, b] = olSubtree(items, i);
  olChange(() => { items.splice(a, b - a); olFix(); }); toast(b - a > 1 ? `${b - a} lines deleted` : 'Line deleted', 'Undo', () => olHistory('undo'), 8000);
  const next = items[Math.min(a, items.length - 1)]; if (next) olFocus(next.id); else { OL.focusId = null; olBarRefresh(); }
}

/* --- the toolbar along the top: kind, indent, move, done, due date, collapse / expand all, Send to Slides, delete, undo --- */
const OL_ICONS = { outdent: 'M4 6h16|M11 12h9|M11 18h9|M8 9.5L4.5 12 8 14.5', indent: 'M4 6h16|M11 12h9|M11 18h9|M4.5 9.5L8 12l-3.5 2.5', done: 'M4 12.5l5 5L20 6.5',
  due: 'M4 6h16v14H4z|M4 10h16|M8 3v4|M16 3v4', collapse: 'M7 4l5 5 5-5|M7 20l5-5 5 5', expand: 'M7 9l5-5 5 5|M7 15l5 5 5-5', text: 'M9 6h11|M9 12h11|M9 18h11|M4.5 6h.01|M4.5 12h.01|M4.5 18h.01', num: 'M10 6h10|M10 12h10|M10 18h10|M3.5 5L5 4v5|M3.5 15.5a1.3 1.3 0 1 1 2.2 1L3.5 19H6',
  todo: 'M4 4h6v6H4z|M4 14h6v6H4z|M14 7h6|M14 17h6|M5.5 7l1.2 1.2L9 5.5', tag: 'M4 4h7l9 9-7 7-9-9z|M8 8h.01', filter: 'M4 5h16l-6 7v6l-4 2v-8z', slides: 'M3 5h18v12H3z|M8 21h8|M12 17v4' };
const olCur = () => (OL.doc && OL.focusId && OL.doc.items.find(x => x.id === OL.focusId)) || null;
/** Can this line move up / down among the lines at its depth? (the same rules as Alt+Shift+↑↓) */
function olCanMove(it, dir) {
  const items = OL.doc.items, i = olIdx(it), [a, b] = olSubtree(items, i);
  if (dir < 0) { let p = a - 1; while (p >= 0 && items[p].depth > it.depth) p--; return p >= 0 && items[p].depth === it.depth; }
  return b < items.length && items[b].depth === it.depth;
}
function olBar() {
  const it = olCur(), items = OL.doc.items, i = it ? olIdx(it) : -1, anyKids = items.some((x, k) => olHasKids(items, k)), closed = olClosed();
  OL.barId = OL.focusId;
  // off: why the button can't be used now (it stays visible and its tooltip says so)
  const B = (id, label, fn, { off = '', on = null, popup = false } = {}) => {
    const tip = off ? `${label.split(' — ')[0]} — ${off}` : label;
    const el = h('button', { class: 'pgbb olb-' + id + (on ? ' on' : ''), type: 'button', 'aria-label': tip, title: tip, disabled: !!off, 'aria-pressed': on == null ? null : String(!!on), 'aria-haspopup': popup ? 'true' : null },
      ic(OL_ICONS[id] || PG_BAR_ICONS[id] || RAIL_ICONS[id]));
    el.addEventListener('pointerdown', e => e.preventDefault()); // the cursor stays in the line
    el.addEventListener('click', () => fn(el)); return el;
  };
  const sep = () => h('span', { class: 'pgbsep', role: 'separator' }), none = it ? '' : 'click into a line first', filtered = OL.filter ? 'show all lines first' : '', now = it && olKindOf(it);
  const kind = h('select', { class: 'inp pgbtype olbkind', 'aria-label': 'Kind of line', title: it ? 'Kind of line. Or type # ## ### and a space for headings' : 'Kind of line — ' + none, disabled: !it },
    ...(it ? [] : [h('option', { value: '' }, 'No line selected')]), ...OL_KINDS.map(([k, l]) => h('option', { value: k, selected: now === k }, l)));
  kind.addEventListener('change', () => { if (it && kind.value) olChange(() => olSetKind(it, kind.value), it.id); });
  const K = (k, label, keys) => B(k, `${label} (type ${keys} and a space)`, () => olChange(() => olSetKind(it, k), it.id), { off: none, on: it ? now === k : null });
  return h('div', { class: 'pgbar olbar', role: 'toolbar', 'aria-label': 'Outline toolbar' }, kind, K('text', 'Bullet', '-'), K('num', 'Numbered', '1.'), K('todo', 'To-do', '[ ]'), sep(),
    B('outdent', 'Outdent (Shift+Tab)', () => olIndent(it, -1), { off: none || (it.depth === 0 ? 'already at the left' : '') }),
    B('indent', 'Indent (Tab)', () => olIndent(it, 1), { off: none || (i === 0 || items[i - 1].depth < it.depth ? 'it needs a line above it at the same level' : '') }), sep(),
    B('up', 'Move up (Alt+Shift+↑)', () => olMove(it, -1), { off: none || filtered || (olCanMove(it, -1) ? '' : 'already the first at its level') }),
    B('down', 'Move down (Alt+Shift+↓)', () => olMove(it, 1), { off: none || filtered || (olCanMove(it, 1) ? '' : 'already the last at its level') }), sep(),
    B('done', it && it.kind === 'todo' ? (it.done ? 'Mark as not done (Ctrl+Enter)' : 'Mark as done (Ctrl+Enter)') : 'Mark as done (Ctrl+Enter)', () => olChange(() => { it.done = !it.done; }, it.id), { off: none || (it.kind === 'todo' ? '' : 'only to-dos can be done'), on: it && it.kind === 'todo' ? !!it.done : null }),
    B('due', it && it.due ? 'Change the due date (Alt+Shift+D)' : 'Due date (Alt+Shift+D)', el => olDuePop(it, el), { off: none, on: it ? !!it.due : null, popup: true }),
    B('tag', 'Tag (or type #word in the line)', el => olTagPop(it, el), { off: none, on: it ? !!(it.tags || []).length : null, popup: true }), sep(),
    B('collapse', 'Collapse all (Alt+Shift+C) — show only the top lines', () => { olSetClosed(new Set(items.filter((x, k) => olHasKids(items, k)).map(x => x.id))); const top = it && items.slice(0, i + 1).reverse().find(x => x.depth === 0); drawOutline(); if (top) olFocus(top.id); }, { off: filtered || (anyKids ? '' : 'no line has lines under it') }),
    B('expand', 'Expand all (Alt+Shift+E)', () => { olSetClosed(new Set()); drawOutline(); if (it) olFocus(it.id); }, { off: filtered || (!anyKids || !closed.size ? 'nothing is collapsed' : '') }),
    B('filter', 'Filter (Alt+Shift+F) — open to-dos, done to-dos or a tag', el => olFilterPop(el), { off: items.length ? '' : 'write a line first', on: !!OL.filter, popup: true }),
    SLIDES_TOOL ? B('slides', 'Send to Slides — with the lines under it', () => olOpenSend(it), { off: none }) : null, sep(),
    B('undo', 'Undo (Ctrl+Z)', () => olHistory('undo')), B('redo', 'Redo (Ctrl+Y)', () => olHistory('redo')), sep(),
    B('trash', 'Delete the line (Alt+Shift+Delete) — with the lines under it', () => olDelete(it), { off: none })); // #125: Trash is always last
}

/* --- #125 tags: a tag is a #word in the line, so the button only writes or removes that word --- */
function olToggleTag(it, tag) {
  const has = (it.tags || []).includes(tag) || olTags(it.text).includes(tag);
  olChange(() => {
    if (has) it.text = (it.text || '').replace(new RegExp(`(^|\\s)#${tag}(?![\\p{L}\\p{N}_-])`, 'giu'), '').trim();
    else it.text = ((it.text || '').trimEnd() + ' #' + tag).trimStart();
    const t = [...new Set([...(it.tags || []).filter(x => x !== tag), ...olTags(it.text)])]; if (t.length) it.tags = t; else delete it.tags;
  }, it.id);
}
const olAllTags = () => [...new Set(OL.doc.items.flatMap(x => x.tags || []))].sort();
function olTagPop(it, anchor) {
  const inp = h('input', { class: 'inp', placeholder: 'New tag', maxLength: 41, 'aria-label': 'New tag' }), all = olAllTags().slice(0, 40);
  const add = () => { const t = inp.value.trim().replace(/^#+/, '').replace(/\s+/g, '-').replace(/[^\p{L}\p{N}_-]/gu, '').slice(0, 40).toLowerCase(); if (!t) return inp.focus(); pop.remove(); if ((it.tags || []).includes(t)) return olFocus(it.id); olToggleTag(it, t); };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); add(); } });
  const pop = popover(anchor, h('div', { class: 'pglinkpop', role: 'dialog', 'aria-label': 'Tags' }, h('b', {}, 'Tags'),
    all.length ? h('div', { class: 'pgprow oltagrow', role: 'group', 'aria-label': 'Tags in this outline' }, ...all.map(t => { const on = (it.tags || []).includes(t); return h('button', { class: 'pbtn' + (on ? ' on' : ''), type: 'button', 'aria-pressed': String(on), onclick: () => { pop.remove(); olToggleTag(it, t); } }, '#' + t); })) : null,
    h('div', { class: 'pgprow' }, inp, h('button', { class: 'btn', type: 'button', onclick: add }, 'Add'))));
  pop.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); pop.remove(); olFocus(it.id); } });
  setTimeout(() => inp.focus(), 0);
}

/* --- #125 filter: only what is shown changes, never the outline; it is not saved --- */
const olMatch = (x, f) => f === 'open' ? x.kind === 'todo' && !x.done : f === 'done' ? x.kind === 'todo' && !!x.done : (x.tags || []).includes(f.slice(4));
/** The lines to show under the filter: index → true for a match, false for a line shown only because one under it matches. */
function olShown() {
  if (!OL.filter) return null;
  const items = OL.doc.items, out = new Map(), path = [];
  items.forEach((x, i) => { path.length = Math.min(path.length, x.depth); path[x.depth] = i;
    if (olMatch(x, OL.filter) || x.id === OL.keep) { path.slice(0, -1).forEach(j => { if (!out.has(j)) out.set(j, false); }); out.set(i, true); } });
  return out;
}
function olSetFilter(f) { OL.filter = f; OL.keep = null; drawOutline(); const b = OL.root.querySelector('.olb-filter'); if (b) b.focus(); }
function olFilterNote() {
  const f = OL.filter, n = OL.doc.items.filter(x => olMatch(x, f)).length, what = f === 'open' ? ['open to-do'] : f === 'done' ? ['done to-do'] : ['line', ' tagged #' + f.slice(4)];
  return h('div', { class: 'olfilter', role: 'status' }, h('span', {}, n ? `Showing ${plural(n, what[0])}${what[1] || ''}` : `No ${what[0]}s${what[1] || ''}`), h('button', { class: 'btn', type: 'button', onclick: () => olSetFilter(null) }, 'Show all lines'));
}
function olFilterPop(anchor) {
  const now = OL.filter, opt = (f, label) => h('button', { class: 'mitem' + (now === f ? ' on' : ''), type: 'button', role: 'menuitemradio', 'aria-checked': String(now === f), onclick: () => { pop.remove(); olSetFilter(f); } }, label);
  const pop = popover(anchor, h('div', { class: 'menu olmenu olfiltermenu', role: 'menu', 'aria-label': 'Show' }, opt(null, 'All lines'), opt('open', 'Open to-dos'), opt('done', 'Done to-dos'),
    ...olAllTags().slice(0, 40).map(t => opt('tag:' + t, '#' + t))));
  const all = [...pop.querySelectorAll('.mitem')]; (all.find(x => x.classList.contains('on')) || all[0]).focus();
  pop.addEventListener('keydown', e => { const i = all.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); all[(i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length].focus(); }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); pop.remove(); const b = OL.root.querySelector('.olb-filter'); if (b) b.focus(); } });
}
function olBarRefresh() {
  const w = OL.root; if (!w || !OL.doc) return;
  w.querySelectorAll('.olrow.cur').forEach(r => r.classList.remove('cur'));
  const row = OL.focusId && w.querySelector(`.olrow[data-id="${CSS.escape(OL.focusId)}"]`); if (row) row.classList.add('cur');
  const old = w.querySelector('.olbar'); if (old) { const x = old.scrollLeft, bar = olBar(); old.replaceWith(bar); bar.scrollLeft = x; } // on a phone the bar scrolls sideways: keep its place
}
function olDuePop(it, anchor) {
  const due = h('input', { type: 'date', class: 'inp', value: it.due || '', 'aria-label': 'Due date' });
  const set = v => { pop.remove(); olChange(() => { if (v) it.due = v; else delete it.due; }, it.id); };
  due.addEventListener('change', () => set(due.value));
  due.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); pop.remove(); olFocus(it.id); } });
  const pop = popover(anchor, h('div', { class: 'pglinkpop', role: 'dialog', 'aria-label': 'Due date' }, h('b', {}, 'Due date'), due,
    it.due ? h('div', { class: 'pgprow' }, h('button', { class: 'btn', type: 'button', onclick: () => set('') }, 'Remove the date')) : null));
  setTimeout(() => due.focus(), 0);
}

/* --- undo, saving --- */
function olPush() { OL.undo.push(JSON.stringify(OL.doc)); if (OL.undo.length > 120) OL.undo.shift(); OL.redo.length = 0; }
function olChange(fn, focusId, at) { OL.keep = focusId || null; olPush(); fn(); olQueue(); drawOutline(); if (focusId) olFocus(focusId, at); }
function olQueue() { clearTimeout(OL.saveT); OL.saveT = setTimeout(olSave, 400); }
async function olSave() {
  clearTimeout(OL.saveT); OL.saveT = 0; const st = store.tools; if (!st || !OL.doc) return;
  const n = await putOpenDoc('outlines', OL.doc, 'outline'); if (!n || OL.doc.id !== n.id) return;
  OL.doc.rev = n.rev; OL.doc.updatedAt = n.updatedAt;
}
function olHistory(which) {
  const from = which === 'undo' ? OL.undo : OL.redo, to = which === 'undo' ? OL.redo : OL.undo, prev = from.pop(); if (!prev) return;
  clearTimeout(OL.typingT); OL.typingT = 0;
  to.push(JSON.stringify(OL.doc)); OL.doc = { ...JSON.parse(prev), rev: OL.doc.rev }; olQueue(); const f = OL.focusId; drawOutline(); if (f) olFocus(f);
}
async function olLeave() { if (OL.saveT) await olSave(); OL.root = null; OL.focusId = null; toolDocOpen = null; renderTool(); }

/* --- Send to Slides: a point and the lines under it become one slide item (a copy that remembers its source) --- */
/** What a slide keeps of a point: its lines (depth made relative), drawn by the Slides tool. */
function olSnapshot(doc, itemId) {
  const items = doc.items, i = items.findIndex(x => x.id === itemId); if (i < 0) return null;
  const [a, b] = olSubtree(items, i), d0 = items[i].depth, nums = olNums(items).slice(a, b);
  const lines = items.slice(a, b).slice(0, 40).map((x, k) => { const o = { text: x.text || '', depth: x.depth - d0, kind: x.kind }; if (x.kind === 'todo') o.done = !!x.done; if (nums[k]) o.num = nums[k]; return o; });
  return { type: 'outline', w: 760, h: Math.min(500, 40 + lines.length * 34), content: { title: doc.title || '', items: lines } };
}
/** A number that changes when the point or a line under it changes (the slide item's srcRev for outline sources). */
function olRev(snap) { const s = JSON.stringify(snap ? snap.content.items : null); let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; } return x; }
async function olOpenSend(it) {
  const st = store.tools; if (!st) return;
  if (OL.saveT) await olSave();
  const decks = (await st.toolDocs('decks')).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const pick = h('select', { class: 'inp', 'aria-label': 'Deck' }, h('option', { value: '' }, '＋ A new deck'), ...decks.map((d, i) => h('option', { value: d.id, selected: i === 0 }, `${d.title || 'Untitled deck'} (${plural(d.slides.length, 'slide')})`)));
  const newName = h('input', { class: 'inp', value: `${OL.doc.title || 'Outline'} — slides`, maxLength: 200, 'aria-label': 'Name of the new deck' });
  const nameRow = h('label', { class: 'dklab' }, 'New deck name', newName); nameRow.hidden = !!pick.value;
  pick.addEventListener('change', () => { nameRow.hidden = !!pick.value; });
  const title = h('input', { class: 'inp', value: (it.text || '').slice(0, 200), maxLength: 200, 'aria-label': 'Slide title' });
  const n = olSubtree(OL.doc.items, olIdx(it)); const go = h('button', { class: 'btn pri', type: 'button' }, il('slides', 'Send'));
  const close = modal('Send to Slides', h('div', { class: 'sendbox' },
    h('p', { style: 'margin-top:0' }, `This point${n[1] - n[0] > 1 ? ` and the ${plural(n[1] - n[0] - 1, 'line')} under it` : ''} become one new slide at the end of the deck. The slide keeps a copy: when you change these lines, it says “Source changed” until you update it.`),
    n[1] - n[0] > 40 ? h('p', { class: 'warn' }, `A slide has room for the first 40 of these ${n[1] - n[0]} lines. Send smaller parts for the rest; your outline keeps everything.`) : null,
    h('label', { class: 'dklab' }, 'Deck', pick), nameRow, h('label', { class: 'dklab' }, 'Slide title', title)),
    [h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), go]);
  go.onclick = async () => { go.disabled = true; const r = await olSendToSlides(it.id, { deckId: pick.value, deckTitle: newName.value, title: title.value }); close();
    if (r) { drawOutline(); toast(`Sent to “${r.deck.title || 'Untitled deck'}” as slide ${r.index + 1}`, 'Open', () => openDeckAt(r.deck.id, r.index), 8000); } };
  setTimeout(() => go.focus(), 0);
}
async function olSendToSlides(itemId, { deckId = '', deckTitle = '', title = '' } = {}) {
  const st = store.tools, snap = olSnapshot(OL.doc, itemId); if (!st || !snap) return null;
  let deck = deckId ? await st.toolDoc('decks', deckId) : null;
  if (!deck || deck.deletedAt) deck = { id: uid(), title: deckTitle || `${OL.doc.title || 'Outline'} — slides`, spaceId: null, tags: [], size: '16:9', frozen: false, slides: [] };
  const [CW, CH] = DECK_PX[deck.size] || DECK_PX['16:9'], w = Math.min(snap.w, CW - 120), hh = Math.min(snap.h, CH - 120), now = Date.now(), iid = uid();
  const item = { id: iid, x: Math.round((CW - w) / 2), y: Math.round((CH - hh) / 2), w, h: hh, ref: { tool: 'outline', doc: OL.doc.id, part: itemId, snapshot: snap, srcRev: olRev(snap), takenAt: now } };
  deck.slides = [...deck.slides, { id: uid(), title: title.slice(0, 200), items: [item] }];
  const saved = await st.putToolDoc('decks', deck); if (!saved) { toast('The slide could not be made.'); return null; }
  await st.putLink({ id: 'ln-' + uid(), from: { tool: 'outline', doc: OL.doc.id, part: itemId }, to: { tool: 'slides', doc: saved.id, part: iid }, mode: 'send', at: now });
  await refreshBacklinks();
  return { deck: saved, index: saved.slides.length - 1 };
}

/* --- Make an Outline from a board (a copy; each line remembers its card) --- */
async function outlineFromBoard() {
  const st = store.tools; if (!st) return;
  await saveNow(); await saveChain;
  const { nodes, edges } = await boardModel(), T = store.v2api.tree, tree = T.outlineTree(nodes, edges, sizeOnBoard);
  const items = [], from = [];
  const walk = (id, depth) => {
    const c = S.cards[id]; if (!c) return; depth = Math.min(depth, 12); // #139: a longer chain goes on at the deepest level, no card is left out
    const text = c.type === 'board' ? boardTitle(c.id) : String(c[outlineKey(c)] || c.text || c.url || '').split('\n')[0].slice(0, 2000);
    const it = { id: uid(), text, depth, kind: c.type === 'frame' ? 'heading' : 'text' }; items.push(it); from.push([c.id, it.id]);
    if (c.type === 'todo') (c.items || []).forEach(x => items.push({ id: uid(), text: x.t || '', depth: Math.min(depth + 1, 12), kind: 'todo', done: !!x.d }));
    (tree.children.get(id) || []).forEach(k => walk(k, depth + 1));
  };
  tree.roots.forEach(id => walk(id, 0));
  const d = await st.putToolDoc('outlines', { id: uid(), title: boardTitle(cur), spaceId: null, tags: [], items });
  if (!d) return toast('The outline could not be made.');
  const now = Date.now();
  for (const [cid, iid] of from) await st.putLink({ id: 'ln-' + uid(), from: { tool: 'board', doc: cur, part: cid }, to: { tool: 'outline', doc: d.id, part: iid }, mode: 'copy', at: now });
  await setTool('outline'); toolDocOpen = d.id; await renderTool();
  toast(`Made an outline from “${boardTitle(cur)}” — the board is unchanged.`);
}

$('#makeOutlineBtn').addEventListener('click', () => { $('#moreMenu').hidden = true; if (!store.tools) return toast('Outlines aren’t available here yet.'); outlineFromBoard(); });
