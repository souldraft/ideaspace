// Ideaspace — the left rail for the card you clicked (#172, decision 023). Click a card and the rail swaps to that card's
// own tools: text style, insert, bold, italic, lists, align, link…; the arrow at the top brings the normal tools back.
// The buttons come from the card's own bar (toolbar(c) in board.js), so both always do the same; the text tools for
// notes are here. On a phone the rail along the bottom stays as it is. Loaded as a classic script after toolhost.js.
const CR_WIDE = matchMedia('(min-width: 721px)');
Object.assign(LIC, { bold: 'M7 5h6a3.5 3.5 0 0 1 0 7H7z|M7 12h7a3.5 3.5 0 0 1 0 7H7z', italic: 'M10 5h8|M6 19h8|M14 5l-4 14', textstyle: 'M5 7V5h14v2|M12 5v14|M9 19h6', insert: 'M4 6h16|M4 12h8|M4 18h8|M18 10v8|M14 14h8' });
let crKey = '', crBack = null; // crBack: the card for which the normal tools were asked back
const crCardEl = id => canvas().querySelector(`.card[data-id="${CSS.escape(id)}"]`);
const crBody = id => { const el = crCardEl(id); return el && el.querySelector('textarea:not(.nhead):not(.nsub)'); };

/** The note's text for a text tool; null: nothing to do. From the heading the first press only takes you into the text (headings have no marks), unless it is still empty. */
function crText(id) {
  const t = crBody(id), a = document.activeElement; if (!t || t.readOnly) return null;
  if (a === t || !a || !a.closest || a.closest('.card') !== t.closest('.card')) return t;
  t.focus({ preventScroll: true }); t.setSelectionRange(t.value.length, t.value.length); return t.value ? null : t;
}
/* ---------- text tools for a note: Markdown marks, on the selection, the word at the caret, or (not typing) the whole note ---------- */
const CR_LEAD = /^(\s*(?:(?:[-*•] )?\[[ xX]\] |[-*•] |\d+[.)] |#{1,6} |> ?)?)(.*)$/;
/** Replace a piece of the text. While typing it goes in as typed text, so Ctrl+Z in the note takes it back. */
function crPut(t, a, b, text, s, e) {
  const live = document.activeElement === t; let ok = false;
  if (live) { t.setSelectionRange(a, b); try { ok = document.execCommand(text ? 'insertText' : 'delete', false, text); } catch {} }
  if (!ok) { t.setRangeText(text, a, b, 'end'); t.dispatchEvent(new Event('input', { bubbles: true })); }
  if (live) t.setSelectionRange(s, e);
}
function crRange(t) {
  const v = t.value; if (document.activeElement !== t) return [0, v.length];
  let a = t.selectionStart, b = t.selectionEnd;
  if (a === b) { const w = /[\p{L}\p{N}_'’]/u; while (a > 0 && w.test(v[a - 1])) a--; while (b < v.length && w.test(v[b])) b++; }
  return [a, b];
}
function crMark(id, m) { // m: '**' or '*'
  const t = crText(id); if (!t) return;
  const v = t.value, n = m.length; let [a, b] = crRange(t);
  if (a === b) return crPut(t, a, b, m + m, a + n, a + n); // nothing there yet: type between the marks
  const stars = s => [s.match(/^\*{0,3}/)[0].length, s.match(/\*{0,3}$/)[0].length], has = k => n === 2 ? k >= 2 : k === 1 || k === 3;
  // the marks may be just outside what is selected
  let o = 0; while (o < 3 && v[a - 1 - o] === '*' && v[b + o] === '*') o++; a -= o; b += o;
  const parts = v.slice(a, b).split('\n').map((l, i) => { // each line on its own: marks don't reach over a line end
    const atStart = i > 0 || a === 0 || v[a - 1] === '\n', [, lead, rest] = atStart ? l.match(CR_LEAD) : [0, '', l], c = rest.trim(), at = rest.indexOf(c), [x, y] = stars(c), k = c.length > 2 * Math.min(x, y) ? Math.min(x, y) : 0;
    return { lead: lead + rest.slice(0, at), c, tail: rest.slice(at + c.length), k };
  });
  const full = parts.filter(p => p.c); if (!full.length) return;
  const off = full.every(p => has(p.k));
  const out = parts.map(p => { if (!p.c || has(p.k) !== off) return p.lead + p.c + p.tail;
    if (off) return p.lead + p.c.slice(n, -n) + p.tail;
    const edge = '*'.repeat(p.k); let inner = p.c.slice(p.k, p.c.length - p.k); inner = n === 2 ? inner.replace(/\*+/g, '') : inner.replace(/(^|[^*])\*(?!\*)/g, '$1'); // a mark inside its own kind would show as a star
    return p.lead + m + edge + inner + edge + m + p.tail; }).join('\n');
  crPut(t, a, b, out, a, a + out.length);
}
function crList(id, kind) { // 'ul' or 'ol': the lines you are on; again takes it off
  const t = crText(id); if (!t) return; const v = t.value, live = document.activeElement === t;
  const a = live ? v.lastIndexOf('\n', t.selectionStart - 1) + 1 : 0; let b = live ? v.indexOf('\n', t.selectionEnd) : v.length; if (b < 0) b = v.length;
  const L = v.slice(a, b).split('\n'), re = kind === 'ul' ? /^\s*[-*•] (?!\[[ xX]\] )/ : /^\s*\d+[.)] /, some = L.some(l => l.trim()), on = L.filter(l => l.trim()).every(l => re.test(l)) && some; let n = 0;
  const out = L.map(l => { if (some && !l.trim()) return l; const [, sp, rest] = l.match(/^(\s*)(?:(?:[-*•] )?\[[ xX]\] |[-*•] |\d+[.)] )?(.*)$/); return on ? sp + rest : sp + (kind === 'ul' ? '- ' : ++n + '. ') + rest; }).join('\n');
  const end = a + out.length; crPut(t, a, b, out, L.length > 1 ? a : end, end);
}
async function crLink(id) {
  const t = crText(id); if (!t) return; const live = document.activeElement === t; let [a, b] = live ? crRange(t) : [t.value.length, t.value.length];
  const words = t.value.slice(a, b), old = words.match(/^\[([^\]]+)\]\((https?:[^)\s]+)\)$/); if (/\n/.test(words)) return toast('Select words on one line to make a link.');
  let u = await ask('Link', 'https://…', old ? old[2] : /^https?:\/\/\S+$/.test(words) ? words : ''); if (!u) return;
  if (!/^[a-z][\w+.-]*:/i.test(u)) u = 'https://' + u;
  if (!/^https?:/i.test(u) || !safeUrl(u)) return toast('That isn’t a web address.');
  const now = crBody(id); if (!now || now.readOnly || now.value.slice(a, b) !== words) return; // the note changed meanwhile
  const text = (old ? old[1] : words.trim() || hostOf(u) || u).replace(/[[\]]/g, ''), md = (!words && a > 0 && !/\s/.test(now.value[a - 1]) ? ' ' : '') + `[${text}](${u.replace(/\(/g, '%28').replace(/\)/g, '%29').replace(/\s/g, '%20')})`;
  if (live) now.focus({ preventScroll: true }); crPut(now, a, b, md, a + md.length, a + md.length);
}
/** Ctrl+B and Ctrl+I while typing; Enter goes on with a list, and on an empty item ends it. */
document.addEventListener('keydown', e => {
  const t = e.target; if (!t || !t.matches || e.isComposing || !t.matches('#canvas .card.note textarea:not(.nhead):not(.nsub)') || t.readOnly) return;
  const id = t.closest('.card').dataset.id, k = (e.key || '').toLowerCase();
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (k === 'b' || k === 'i')) { e.preventDefault(); e.stopPropagation(); return crMark(id, k === 'b' ? '**' : '*'); }
  if (k !== 'enter' || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || t.selectionStart !== t.selectionEnd) return;
  const at = t.selectionStart, a = t.value.lastIndexOf('\n', at - 1) + 1, m = t.value.slice(a, at).match(/^(\s*)(?:([-*•]) (\[[ xX]\] )?|(\d+)([.)]) )(.*)$/); if (!m) return;
  e.preventDefault();
  if (!m[6].trim() && !/\S/.test(t.value.slice(at).split('\n')[0])) return crPut(t, a, at, '', a, a);
  const next = '\n' + m[1] + (m[2] ? m[2] + ' ' + (m[3] ? '[ ] ' : '') : (+m[4] + 1) + m[5] + ' '); crPut(t, at, at, next, at + next.length, at + next.length);
}, true);
/** Typing “- ” or “2. ” yourself after Enter already put it there: once is enough. */
document.addEventListener('input', e => {
  const t = e.target; if (e.inputType !== 'insertText' || e.data !== ' ' || !t.matches || !t.matches('#canvas .card.note textarea:not(.nhead):not(.nsub)')) return;
  const at = t.selectionStart, a = t.value.lastIndexOf('\n', at - 1) + 1, m = t.value.slice(a, at).match(/^(\s*(?:[-*•]|\d+[.)]) )((?:[-*•]|\d+[.)]) )$/); if (m) crPut(t, a, at, m[1].match(/^\s*/)[0] + m[2], at - m[1].trimStart().length, at - m[1].trimStart().length);
});

/* ---------- the rail ---------- */
/** The buttons for a card: [key, name, icon or element, what it does, big label?]. Those marked "own" are the bar's own buttons. */
function crItems(c) {
  const src = [...toolbar(c).children].filter(b => b.tagName === 'BUTTON' && !b.classList.contains('tbdone')), used = new Set();
  const own = (test, key, name, icon, big) => { const b = src.find(x => !used.has(x) && test(x)); if (!b) return []; used.add(b); return [{ key, name, icon, big, b }]; };
  const is = n => b => (b.title || '').startsWith(n), cls = n => b => b.classList.contains(n), mk = (key, name, icon, run, big) => [{ key, name, icon, run, big }], edit = !c.locked;
  const more = own(cls('tbmore'), 'more', 'More', 'more'), lock = own(cls('tblock'), 'lock', 'Unlock', 'lockOn');
  if (!edit) return [...own(is('Open this board'), 'open', 'Open', 'external', 1), ...own(is('View the page'), 'view', 'View', 'eye', 1), ...own(is('Open in your'), 'open', 'Open', 'external'), ...lock, ...more];
  const icons = c.type === 'board' ? mk('icon', 'Icon', h('span', { class: 'cremo', 'aria-hidden': 'true' }, c.icon || '▦'), b => popover(b, h('div', { class: 'menu ctbpop cricons', role: 'group', 'aria-label': 'Icon' }, ...ICONS.map(ic => h('button', { type: 'button', 'aria-label': 'Icon ' + ic, onclick: () => { document.querySelectorAll('.pop').forEach(p => p.remove()); c.icon = ic; save(); rerender(c.id); } }, ic))))) : [];
  const style = own(cls('tbstyle'), 'style', c.type === 'image' || c.type === 'shape' ? 'Style' : 'Text style', 'textstyle', 1);
  const insert = ['draw', 'board'].includes(c.type) ? [] : mk('insert', 'Insert', 'insert', b => openInsertMenu(c.id, b), 1);
  const note = c.type !== 'note' ? [] : [...mk('bold', 'Bold (Ctrl+B)', 'bold', () => crMark(c.id, '**')), ...mk('italic', 'Italic (Ctrl+I)', 'italic', () => crMark(c.id, '*')), ...mk('ul', 'Bulleted list', 'list', () => crList(c.id, 'ul')), ...mk('ol', 'Numbered list', 'numlist', () => crList(c.id, 'ol')),
    ...own(is('Align'), 'align', 'Align text', { center: 'alignC', right: 'alignR' }[c.align] || 'alignL'), ...mk('link', 'Link', 'link', () => crLink(c.id))];
  const todo = c.type === 'todo' ? mk('task', 'Add a task', 'todo', () => { c.items.push({ id: uid(), t: '', d: false }); save(); rerender(c.id, c.items.length - 1); }) : [];
  return [...own(is('Open this board'), 'open', 'Open', 'external', 1), ...own(is('View the page'), 'view', 'View', 'eye', 1), ...own(is('Open in your'), 'open', 'Open in a browser tab', 'external'), ...own(is('Present from'), 'present', 'Present', 'present', 1),
    ...style, ...icons, ...own(is('Shape'), 'shape', 'Shape', null), ...own(cls('tbcol'), 'colour', 'Colour', null), ...insert, ...note, ...todo,
    ...own(is('Bold'), 'bold', 'Bold', 'bold'), ...own(is('Text size'), 'size', 'Text size', null), ...own(is('Frame size'), 'fsize', 'Size', 'layout'), ...own(is('Earlier slide'), 'earlier', 'Earlier slide', 'chevU'), ...own(is('Later slide'), 'later', 'Later slide', 'chevD'), ...own(is('Remove the group'), 'ungroup', 'Ungroup', 'group'), ...lock, ...more];
}
const CR_KIND = { note: 'note', link: 'link', image: 'picture', todo: 'to-do list', board: 'board', shape: 'shape', frame: 'slide', draw: 'drawing' };
/** Runs with the card's other overlays, at most once a frame; it only builds again when something it shows has changed. */
function syncCardRail() {
  const rail = $('#tools'); if (!rail || !S) return;
  if (typeof boardsOn !== 'undefined' && boardsOn) { crKey = null; return; } // #187: the Boards page has its own
  const c = selected && S.cards[selected]; if (crBack && crBack !== selected) crBack = null;
  const on = !!c && !crBack && !msel.size && !mode && tool === 'board' && CR_WIDE.matches && !document.body.classList.contains('co-viewer');
  const key = !on ? '' : JSON.stringify([c.id, c.type, c.kind, c.locked, c.color, c.align, c.icon, c.stroke, c.fill, c.bold, c.fs, c.w, c.h, c.url].slice(0, c.type === 'frame' ? 13 : 11).concat(c.url || ''));
  if (key === crKey) return; const was = $('#cardRail'), same = was && on && was.dataset.id === c.id, had = was && was.contains(document.activeElement) ? document.activeElement.dataset.k : null; crKey = key;
  rail.classList.toggle('forcard', on); if (was) was.remove();
  if (!on) { rail.setAttribute('aria-label', 'Tools'); return; }
  const what = c.kind === 'group' ? 'group' : CR_KIND[c.type] || 'card'; rail.setAttribute('aria-label', `Tools for this ${what}`);
  const box = h('div', { id: 'cardRail', role: 'group', 'aria-label': `Tools for this ${what}`, dataset: { id: c.id } },
    h('button', { type: 'button', class: 'tool crback', 'aria-label': 'Back to all tools', dataset: { k: 'back' }, onclick: () => { crBack = c.id; syncCardRail(); } }, lic('arrowL')), h('span', { class: 'rdiv', role: 'separator' }));
  for (const it of crItems(c)) {
    const b = it.b || h('button', { type: 'button', onclick: e => it.run(e.currentTarget) }), colour = b.querySelector('.cdot');
    b.classList.add('tool', 'crt'); b.dataset.k = it.key; b.removeAttribute('title'); b.setAttribute('aria-label', it.name);
    if (it.icon) b.replaceChildren(typeof it.icon === 'string' ? lic(it.icon) : it.icon); else if (colour) b.replaceChildren(colour); else b.querySelectorAll('.tbcaret').forEach(x => x.remove());
    if (it.key === 'style') { if (c.type === 'note' || c.type === 'todo' || c.type === 'link') b.append(h('i', { class: 'crtint', 'aria-hidden': 'true' })); }
    if (it.big) { b.classList.add('big'); b.append(h('span', { class: 'crl', 'aria-hidden': 'true' }, it.name)); }
    if (it.key === 'more') box.append(h('span', { class: 'rdiv', role: 'separator' }));
    box.append(b);
  }
  box.addEventListener('click', e => { if (e.target.closest('.tbstyle')) styleRail = true; }, true); // before the button's own click opens it
  for (const k of ['pointerdown', 'mousedown']) box.addEventListener(k, e => e.preventDefault()); // the caret stays in the text
  rail.insertBefore(box, $('#trashTool')); if (had) { const f = box.querySelector(`[data-k="${had}"]`); if (f) f.focus({ preventScroll: true }); }
  if (!same && typeof enter === 'function') enter(box, { from: 'fade', dur: 2 });
}
CR_WIDE.addEventListener('change', () => { crKey = null; syncCardRail(); });
