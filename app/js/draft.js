// Ideaspace — paste text, get a draft (#140, decision 018). Reads pasted text (notes, an email, a list, Markdown) into
// headings, points, to-dos, tables and links with fixed rules, shows it, and makes an outline, a page, a map or a board
// of it. Everything happens in this tab: no AI service, nothing is sent anywhere.
// The promise, checked by tests/unit/draft.test.mjs: no word that goes in is lost.
// Loaded as a classic script after page.js. Text only ever goes into textContent, input values and the documents.

/* ---------- reading ---------- */
const DR_BULLET = /^([-*•‣◦▪●·–—]|o(?=\s))\s+/, DR_BOX = /^(?:[-*•]\s+)?(\[([ xX]?)\]|[☐☑☒✅✔✓])\s*/, DR_TODO = /^(?:[-*•]\s+)?(TODO|To-do|Action|Action item)\s*[:：]\s*/i;
const DR_NUM = /^(\d{1,3}|[a-hA-H]|[ivx]{1,4})[.)]\s+/, DR_RULE = /^(?:-{3,}|\*{3,}|_{3,}|={3,}|(?:[-*_]\s){2,}[-*_])$/, DR_URL = /^<?(https?:\/\/[^\s>]+)>?$/i;
const drWords = s => (s.match(/\S+/g) || []).length;
const drEnds = s => /[.!?;,…。]["'”’)\]]*$/.test(s);
/** Could this line stand alone as a heading? Short, no full stop, not a greeting, starts like a title. */
const drShort = s => s.length <= 70 && drWords(s) <= 9 && !drEnds(s) && !/^(hi|hello|hey|dear|thanks|thank you|regards|best|cheers|kind regards)\b/i.test(s) && /^["“'(]?[\p{Lu}\p{N}\p{Lo}]/u.test(s) && !/https?:|@\w|^\d+([.,:/-]\d+)*$/.test(s);
const drCaps = s => s.length <= 80 && (s.match(/\p{Lu}/gu) || []).length > 2 && s === s.toUpperCase() && drWords(s) <= 12 && !/[.;,]$/.test(s);

/**
 * parseDraft(text, { guess }) → { title, blocks }. A block is one of
 *   { k: 'h', level, text } · { k: 'p' | 'quote' | 'code', text } · { k: 'li', depth, num, text } ·
 *   { k: 'todo', depth, done, text } · { k: 'table', rows } · { k: 'link', url, text } · { k: 'hr' }
 * guess: also find headings in plain text (short lines on their own, CAPITALS, "Costs:", "2.1 Scope").
 */
function parseDraft(text, { guess = true } = {}) {
  const lines = String(text || '').replace(/\r\n?|[\u2028\u2029]/g, '\n').replace(/[\u200B\u2060\uFEFF]/g, '').replace(/[\u00A0\u202F]/g, ' ').split('\n').map(l => l.trimEnd());
  if (lines.some(l => /^\s{0,3}#{1,6}\s+\S/.test(l))) guess = false; // headings are marked: nothing to guess
  const blocks = [], add = b => { blocks.push(b); return b; }; let para = null, stack = [], item = null, blank = true;
  const indent = l => { let n = 0; for (const c of l) { if (c === ' ') n++; else if (c === '\t') n += 4; else break; } return n; };
  const next = i => { let j = i + 1; while (j < lines.length && !lines[j].trim()) j++; return j < lines.length ? { i: j, gap: j > i + 1, t: lines[j].trim() } : null; };
  const listy = x => isItem(x.t) || /\S\t+\S/.test(lines[x.i]) || /^\||\s\|\s/.test(x.t) || DR_URL.test(x.t); // a list, a table or links: what stands above it names it
  const isItem = t => DR_BOX.test(t) || DR_TODO.test(t) || DR_BULLET.test(t) || DR_NUM.test(t);
  const head = (level, t) => { para = item = null; stack = []; return add({ k: 'h', level, text: t }); };
  /* nesting: a line further in than the one above goes one deeper; back out to where that indent was used */
  const depthOf = n => { while (stack.length && n <= stack[stack.length - 1]) stack.pop(); stack.push(n); return stack.length - 1; };
  const bare = t => t.replace(/^#{1,6}\s+/, '').replace(/ #+$/, '').trimEnd();
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i], t = raw.trim(); let m;
    if (!t) { para = null; blank = true; continue; }
    const wasBlank = blank; blank = false;
    if ((m = t.match(/^(```|~~~)/))) { // code, kept exactly
      let j = i + 1; const body = []; while (j < lines.length && !lines[j].trim().startsWith(m[1])) body.push(lines[j++]);
      const lang = t.slice(3).trim(); add({ k: 'code', text: (lang ? lang + '\n' : '') + body.join('\n') }); i = j; para = item = null; stack = []; continue;
    }
    if (/^#{1,6}\s+\S/.test(t)) { head(Math.min(6, t.match(/^#+/)[0].length), bare(t)); continue; }
    const after = lines[i + 1] === undefined ? '' : lines[i + 1].trim();
    if (!isItem(t) && !t.includes('|') && wasBlank && (/^={3,}$/.test(after) || (/^-{3,}$/.test(after) && t.length <= 100))) { head(after[0] === '=' ? 1 : 2, t); i++; continue; } // underlined
    if (DR_RULE.test(t)) { add({ k: 'hr' }); para = item = null; stack = []; continue; }
    // tables: | a | b | lines, or columns with tabs between them, two rows or more
    const cells = l => l.trim().startsWith('|') || / \| /.test(l) ? l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim()) : /\S\t+\S/.test(l) ? l.trim().split('\t').map(c => c.trim()) : null;
    if (!isItem(t) && cells(raw) && cells(after)) {
      const rows = []; let j = i; while (j < lines.length && lines[j].trim() && cells(lines[j])) { const r = cells(lines[j]); if (!r.every(c => /^:?-{2,}:?$/.test(c))) rows.push(r); j++; }
      if (rows.length > 1) { const w = Math.max(...rows.map(r => r.length)); add({ k: 'table', rows: rows.map(r => [...r, ...Array(w - r.length).fill('')]) }); i = j - 1; para = item = null; stack = []; continue; }
    }
    if ((m = t.match(/^>\s?(.*)$/))) { const last = blocks[blocks.length - 1]; if (last && last.k === 'quote' && !wasBlank) last.text += '\n' + m[1]; else add({ k: 'quote', text: m[1] }); para = item = null; stack = []; continue; }
    if ((m = t.match(DR_URL))) { if (!item || wasBlank || indent(raw) <= stack[stack.length - 1]) { add({ k: 'link', url: m[1], text: '' }); para = item = null; stack = []; continue; } }
    const n = next(i);
    if ((m = t.match(DR_BOX)) || DR_TODO.test(t)) {
      const mm = m || t.match(DR_TODO), done = !!m && (/[xX]/.test(m[2] || '') || /[☑☒✅✔✓]/.test(m[1]));
      para = null; item = add({ k: 'todo', depth: depthOf(indent(raw)), done, text: m ? t.slice(mm[0].length) : t.replace(/^[-*•]\s+/, '') }); continue;
    }
    if (guess && (m = t.match(/^(\d+(?:\.\d+)+)\.?\s+(\S.*)$/)) && drShort(m[2])) { head(Math.min(6, m[1].split('.').length + 1), t); continue; } // "2.1 Scope"
    if ((m = t.match(DR_NUM))) {
      const rest = t.slice(m[0].length); // "2. Method" on its own, with text under it, is a heading; in a run it is a list
      if (guess && /^\d/.test(t) && !indent(raw) && drShort(rest) && wasBlank && n && n.gap && !isItem(n.t)) { head(2, t); continue; }
      const depth = depthOf(indent(raw)); let was = 0; // a list the tools can number themselves counts 1, 2, 3…; any other number (or letter) stays in the text
      for (let j = blocks.length - 1; j >= 0 && blocks[j].depth !== undefined && blocks[j].depth >= depth; j--) if (blocks[j].depth === depth) { was = blocks[j].no || 0; break; }
      para = null; item = add(+m[1] === was + 1 ? { k: 'li', depth, num: true, no: was + 1, text: rest } : { k: 'li', depth, num: false, text: t }); continue;
    }
    if ((m = t.match(DR_BULLET)) && !(m[1] === '—' || m[1] === '–') || (m && !para)) { para = null; item = add({ k: 'li', depth: depthOf(indent(raw)), num: false, text: t.slice(m[0].length) }); continue; }
    if (item && !wasBlank && indent(raw) > stack[stack.length - 1]) { item.text += (item.text ? ' ' : '') + t; continue; } // the rest of a wrapped point
    if ((m = t.match(/^(\*\*|__)(?!\s)([^*_]+)\1:?$/)) && drWords(m[2]) <= 12) { head(3, m[2].trim() + (t.endsWith(':') ? ':' : '')); continue; } // **a line in bold**
    if (guess && !para) {
      const first = !blocks.length;
      if (drCaps(t) && n) { head(first ? 1 : 2, t); continue; }
      if (/[:：]$/.test(t) && t.length <= 70 && drWords(t) <= 9 && n && (listy(n) || (wasBlank && !n.gap)) && !/^(hi|hello|hey|dear)\b/i.test(t)) { head(3, t); continue; }
      if (wasBlank && n && drShort(t) && (listy(n) || (n.gap && !/[:：]$/.test(t) && (first || !drShort(n.t))))) { head(first ? 1 : 2, t); continue; }
    }
    item = null; stack = [];
    if (para && !wasBlank) { // wrapped lines (an email, a PDF) become one paragraph; short lines (a poem, an address) stay lines
      const cut = /\p{Ll}-$/u.test(para.last) && /^\p{Ll}/u.test(t);
      para.text += (para.long || cut || /^\p{Ll}/u.test(t) ? cut ? '' : ' ' : '\n') + t; para.long = raw.length >= 55; para.last = t.slice(-2); // only the end is looked at, so a very long text stays quick
    } else { para = add({ k: 'p', text: t }); para.long = raw.length >= 55; para.last = t.slice(-2); }
  }
  for (const b of blocks) { delete b.long; delete b.last; delete b.no; }
  return { title: drTitle(blocks), blocks };
}
/** A heading at the very start that stands above all the others is the draft's title, not its first section. */
function drTitle(blocks) {
  const f = blocks[0]; if (!f || f.k !== 'h') return '';
  const others = blocks.slice(1).filter(b => b.k === 'h');
  if (blocks.length < 2 || !(others.every(b => b.level > f.level) || (blocks[1].k === 'h' && blocks[1].level > f.level && f.level === 1 && others.every(b => b.level >= f.level + 1)))) return '';
  if (f.text.length > 200) return ''; blocks.shift(); return drClean(f.text).replace(/[:：]$/, '');
}
/** Without the ** of Markdown, for places that show plain text; a link keeps its address. */
const drClean = s => String(s).replace(/\*\*(?!\s)([^*\n]+)\*\*/g, '$1').replace(/__(?!\s)([^_\n]+)__/g, '$1').replace(/\[([^\[\]\n]{1,500})\]\((https?:\/\/[^)\s]+)\)/g, '$1 ($2)');
/** Every block with its place in the tree: headings nest by level, the rest under the heading above it. */
function drTree(blocks) {
  const open = []; let base = 0;
  return blocks.map(b => {
    if (b.k === 'h') { while (open.length && open[open.length - 1] >= b.level) open.pop(); open.push(b.level); base = open.length; return Object.assign({ at: base - 1 }, b); }
    return Object.assign({ at: base + (b.depth || 0) }, b);
  });
}
const drPieces = (s, n) => { const out = []; s = String(s); while (s.length > n) { let i = Math.max(s.lastIndexOf('\n', n), s.lastIndexOf(' ', n)); if (i < n / 2) i = n; out.push(s.slice(0, i)); s = s.slice(i).replace(/^[ \n]/, ''); } out.push(s); return out; };

/* ---------- making the documents (plain data; the stores check it again) ---------- */
function draftOutline(d, id) {
  const items = [], put = (depth, kind, text, x = {}) => drPieces(text, 20000).forEach(t => items.push(Object.assign({ id: id(), depth: Math.min(12, depth), kind, text: t }, x)));
  for (const b of drTree(d.blocks)) {
    if (b.k === 'h') put(b.at, 'heading', drClean(b.text), b.at ? { level: Math.min(3, b.at + 1) } : {});
    else if (b.k === 'todo') put(b.at, 'todo', drClean(b.text), { done: b.done });
    else if (b.k === 'li') put(b.at, 'text', drClean(b.text), b.num ? { num: true } : {});
    else if (b.k === 'table') b.rows.forEach(r => put(b.at, 'text', r.filter(Boolean).map(drClean).join(' · ')));
    else if (b.k === 'link') put(b.at, 'text', b.url);
    else if (b.k !== 'hr') put(b.at, 'text', b.k === 'code' ? b.text : drClean(b.text));
  }
  return { items: items.slice(0, 10000), left: Math.max(0, items.length - 10000) };
}
function draftPage(d, id) {
  const blocks = []; let list = null;
  const put = (type, x) => { list = null; blocks.push(Object.assign({ id: id(), type }, x)); };
  for (const b of drTree(d.blocks)) {
    if (b.k === 'h') put('h' + Math.min(3, b.at + 1), { text: drClean(b.text) });
    else if (b.k === 'li' || b.k === 'todo') {
      const todo = b.k === 'todo', t = drClean(b.text);
      if (t.length > 1900) { put('p', { text: t }); continue; }
      if (!list || list.k !== b.k || list.b.items.length >= 400 || (!todo && !b.depth && list.b.ordered !== b.num)) { const x = todo ? { id: id(), type: 'todo', items: [] } : { id: id(), type: 'list', ordered: !!b.num, items: [] }; blocks.push(x); list = { k: b.k, b: x }; }
      list.b.items.push(todo ? { t, d: b.done } : '\u2003'.repeat(b.depth) + t);
    }
    else if (b.k === 'table') { if (b.rows[0].length > 30 || b.rows.some(r => r.some(c => c.length > 2000))) b.rows.forEach(r => put('p', { text: r.join(' · ') })); else for (let i = 0; i < b.rows.length; i += 200) put('table', { rows: b.rows.slice(i, i + 200).map(r => r.map(drClean)) }); }
    else if (b.k === 'link') { if (b.url.length > 2000) put('p', { text: b.url }); else put('link', { url: b.url, text: b.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''), kind: 'web' }); }
    else if (b.k === 'hr') put('divider', {});
    else drPieces(b.k === 'code' ? b.text : drClean(b.text), 20000).forEach(t => put(b.k, { text: t }));
  }
  return { blocks: blocks.slice(0, 5000), left: Math.max(0, blocks.length - 5000) };
}
/** A map idea is a few words: a longer paragraph shows its beginning and keeps the whole text in the idea's note. */
function draftMap(d, title, id) {
  const rootId = id(), nodes = { [rootId]: { text: title } }, edges = [], path = [rootId]; let left = 0, n = 1;
  for (const b of drTree(d.blocks)) {
    const rows = b.k === 'table' ? b.rows.map(r => r.filter(Boolean).join(' · ')) : b.k === 'hr' ? [] : [b.k === 'link' ? b.url : b.text];
    for (const r of rows) {
      if (n >= 1000) { left++; continue; }
      const t = b.k === 'code' ? r : drClean(r), one = t.replace(/\s+/g, ' ').trim(), k = id(), x = { text: (b.k === 'todo' ? (b.done ? '☑ ' : '☐ ') : '') + one };
      if (one.length > 140) { x.text = x.text.slice(0, 90).replace(/\s+\S*$/, '') + '…'; x.note = t; }
      const at = Math.min(b.at + 1, path.length); nodes[k] = x; edges.push({ id: id(), from: path[at - 1], to: k }); path.length = at; path.push(k); n++;
    }
  }
  return { rootId, nodes, edges, left };
}
/** Cards for a board: a column per main section. Notes keep the Markdown (cards show it), to-dos and links get their own cards. */
function draftCards(d) {
  const cols = []; let col = null, note = null;
  const H = s => 74 + s.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 40)), 0) * 24;
  const start = title => { col = { cards: [] }; note = null; if (title) { note = { type: 'note', title, text: '' }; col.cards.push(note); } cols.push(col); };
  const say = t => { if (!col) start(''); if (note && note.text && note.text.length + t.length > 1200) note = null; if (!note) { note = { type: 'note', text: '' }; col.cards.push(note); } note.text += (note.text ? '\n' : '') + t; };
  const tree = drTree(d.blocks), heads = tree.filter(b => b.k === 'h').length; let sub = '';
  for (const b of tree) {
    if (b.k === 'h' && !b.at) { start(drClean(b.text)); sub = ''; continue; }
    if (b.k === 'h') { sub = drClean(b.text); say((note && note.text ? '\n' : '') + '#'.repeat(Math.min(3, b.at + 1)) + ' ' + sub); continue; }
    if (b.k === 'todo' && b.text.length > 1900) { drPieces(b.text, 1200).forEach(x => say(x)); continue; }
    if (b.k === 'todo') {
      if (!col) start(''); const last = col.cards[col.cards.length - 1];
      let c = last && last.type === 'todo' && last.items.length < 200 ? last : null; if (!c) { const named = note && note.title && !note.text && last === note; if (named) col.cards.pop(); c = { type: 'todo', title: named ? note.title : 'To do', items: [] }; col.cards.push(c); note = null; } // the heading above to-dos names their card
      c.items.push({ t: drClean(b.text), d: b.done }); continue;
    }
    if (b.k === 'link' && b.url.length <= 2000) { if (!col) start(''); col.cards.push({ type: 'link', url: b.url }); note = null; continue; }
    if (b.k === 'hr') continue;
    const t = b.k === 'li' ? '  '.repeat(b.depth) + (b.num ? '1. ' : '- ') + b.text : b.k === 'table' ? b.rows.map(r => '- ' + r.filter(Boolean).join(' · ')).join('\n') : b.k === 'link' ? b.url : b.text;
    if (b.k === 'li' && b.num) { const l = note && note.text.split('\n'), p = l && l.reverse().find(x => x.startsWith('  '.repeat(b.depth)) && !/^\s/.test(x.slice(2 * b.depth))), m = p && p.trim().match(/^(\d+)\. /); say('  '.repeat(b.depth) + (m ? +m[1] + 1 : 1) + '. ' + b.text); continue; }
    drPieces(t, 1200).forEach((x, i) => say((b.k !== 'li' && note && note.text && !i ? '\n' : '') + x));
  }
  let y0 = 60, rowH = 0; const cards = [], per = Math.min(4, Math.max(1, cols.length));
  cols.filter(c => c.cards.length).forEach((c, i) => {
    if (i && i % per === 0) { y0 += rowH + 40; rowH = 0; } let y = y0;
    for (const k of c.cards) { k.x = 60 + (i % per) * 360; k.y = y; k.w = 320; y += (k.type === 'link' ? 330 : k.type === 'todo' ? 100 + k.items.reduce((n, x) => n + Math.max(1, Math.ceil(x.t.length / 32)), 0) * 34 : H(k.text) + (k.title ? 34 : 0)) + 24; cards.push(k); }
    rowH = Math.max(rowH, y - y0);
  });
  return cards;
}
/** "2 headings, 5 points, 1 to-do" */
function draftCount(d) {
  const n = k => d.blocks.filter(b => b.k === k).length, w = (c, a, b) => (c ? `${c} ${c === 1 ? a : b}` : '');
  return [w(n('h'), 'heading', 'headings'), w(n('p') + n('quote') + n('code'), 'paragraph', 'paragraphs'), w(n('li'), 'point', 'points'), w(n('todo'), 'to-do', 'to-dos'), w(n('table'), 'table', 'tables'), w(n('link'), 'link', 'links')].filter(Boolean).join(', ');
}

/* ---------- the window ---------- */
let draftKept = ''; // closing by accident doesn't lose what you pasted (kept until you make something of it, or reload)
const DRAFT_TO = { outline: ['Outline', 'list'], page: ['Page', 'page'], map: ['Map', 'map'], board: ['Board', 'board'] };
/** A window that says what it is to a screen reader and keeps Tab inside (also used by copyai.js). */
function dialogBox(box, name) {
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', name);
  box.addEventListener('keydown', e => {
    if (e.key !== 'Tab') return; const f = [...box.querySelectorAll('textarea,input,button,[tabindex="0"]')].filter(x => !x.disabled && x.offsetParent && (x.type !== 'radio' || x.checked)), a = f[0], z = f[f.length - 1];
    if (e.shiftKey ? document.activeElement === a : document.activeElement === z) { e.preventDefault(); (e.shiftKey ? z : a).focus(); }
  });
}
function openDraft(text, kind) {
  if (document.querySelector('.draftbox')) return;
  const before = document.activeElement, can = k => k === 'board' || !!toolStore(), kinds = Object.keys(DRAFT_TO).filter(can);
  let to = kinds.includes(kind) ? kind : kinds.includes(tool) ? tool : 'board', now = null, own = false, timer = 0, busy = false;
  const ta = h('textarea', { class: 'inp drtext', placeholder: 'Paste or type your text here: meeting notes, an email, a list, Markdown…', 'aria-label': 'Your text', spellcheck: false }); ta.value = text || draftKept;
  const title = h('input', { class: 'inp', maxLength: 200, placeholder: 'Draft', 'aria-label': 'Title' }); title.addEventListener('input', () => { own = !!title.value.trim(); });
  const guess = h('input', { type: 'checkbox', checked: true });
  const view = h('div', { class: 'drview', tabindex: '0', role: 'region', 'aria-label': 'Draft' }), count = h('p', { class: 'drcount', role: 'status' });
  const go = h('button', { class: 'btn pri', type: 'button' });
  const pick = h('div', { class: 'drto', role: 'radiogroup', 'aria-label': 'Make' }, ...kinds.map(k => h('label', { class: 'drkind' }, h('input', { type: 'radio', name: 'drto', value: k, checked: k === to, onchange: () => { to = k; label(); } }), ...il(DRAFT_TO[k][1], DRAFT_TO[k][0]))));
  const label = () => { go.textContent = 'Make ' + ({ outline: 'an outline', page: 'a page', map: 'a map', board: 'a board' })[to]; };
  const row = b => {
    const p = { style: `--d:${Math.min(8, b.at)}` }, C = (cls, ...x) => h('div', Object.assign({ class: 'drrow ' + cls }, p), ...x);
    if (b.k === 'h') return C('drh l' + Math.min(3, b.at + 1), drClean(b.text));
    if (b.k === 'li') return C('drli', h('span', { class: 'drm', 'aria-hidden': 'true' }, b.num ? (b.n || 1) + '.' : '•'), h('span', {}, drClean(b.text)));
    if (b.k === 'todo') return C('drli', h('span', { class: 'drm', role: 'img', 'aria-label': b.done ? 'Done' : 'To do' }, b.done ? '☑' : '☐'), h('span', {}, drClean(b.text)));
    if (b.k === 'table') return C('drtab', h('table', {}, ...b.rows.slice(0, 20).map(r => h('tr', {}, ...r.slice(0, 12).map(c => h('td', {}, drClean(c)))))), b.rows.length > 20 || b.rows[0].length > 12 ? h('small', {}, `${b.rows.length} rows, ${b.rows[0].length} columns; all of them are kept`) : null);
    if (b.k === 'link') return C('drlink', b.url); if (b.k === 'hr') return h('hr');
    return C('dr' + b.k, b.k === 'code' ? b.text : drClean(b.text));
  };
  const draw = () => {
    clearTimeout(timer); draftKept = ta.value; now = parseDraft(ta.value, { guess: guess.checked }); const some = now.blocks.length || now.title;
    if (!own) title.value = now.title; go.disabled = !some; const nums = [];
    const tree = drTree(now.blocks).map(b => { if (b.k === 'li' && b.num) { nums.length = b.depth + 1; b.n = nums[b.depth] = (nums[b.depth] || 0) + 1; } else if (b.k === 'li') nums.length = b.depth; else nums.length = 0; return b; });
    view.replaceChildren(...(some ? [...tree.slice(0, 300).map(row), tree.length > 300 ? h('p', { class: 'drcount' }, `… and ${tree.length - 300} more. All of it goes into your draft.`) : null].filter(Boolean) : [h('p', { class: 'drempty' }, 'Your draft appears here.')]));
    count.textContent = some ? draftCount(now) || 'Only a title so far' : '';
  };
  ta.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(draw, ta.value.length > 50000 ? 350 : 120); }); guess.addEventListener('change', draw);
  const body = h('div', { class: 'draftbox' },
    h('p', { class: 'drlead' }, 'It finds the headings, points, to-dos and links in your text. This happens on your device; nothing is sent anywhere.'),
    h('div', { class: 'drcols' }, h('div', { class: 'drcol' }, h('b', {}, 'Your text'), ta, h('p', { class: 'drhelp' }, 'Not right? Start a line with # for a heading, - for a point, [ ] for a to-do.'), h('label', { class: 'agree plain' }, guess, h('span', {}, 'Find headings in plain text too'))),
      h('div', { class: 'drcol' }, h('b', {}, 'Draft'), view, count)),
    h('label', { class: 'dklab' }, 'Title', title), pick);
  const shut = modal('Paste text to draft', body, [h('button', { class: 'btn tert', type: 'button', onclick: () => { shut(); if (before && before.isConnected) before.focus(); } }, 'Cancel'), go], 'wide');
  dialogBox(body.closest('.modal'), 'Paste text to draft');
  go.onclick = async () => { if (busy) return; draw(); if (go.disabled) return; busy = go.disabled = true; const ok = await makeDraft(now, title.value.trim() || 'Draft', to); busy = go.disabled = false; if (ok) { draftKept = ''; shut(); } };
  label(); draw(); setTimeout(() => { if (text) return go.focus(); ta.focus(); ta.select(); }, 30); // text kept from last time is selected: paste to replace it
}
async function makeDraft(d, title, to) {
  const more = n => (n ? ` It was too long for one ${to}: ${n} ${n === 1 ? 'part' : 'parts'} at the end did not fit.` : '');
  if (to === 'board') {
    checkpoint(); const at = cur === 'unsorted' ? curSpace : cur, was = curSpace, b = makeCard('board', at, Object.assign({ title, icon: '📝' }, freeSpot(at)));
    for (const c of draftCards(d)) {
      const { type, items, ...x } = c; if (items) x.items = items.map(i => ({ id: uid(), t: i.t, d: i.d }));
      if (type === 'link') x.title = readableTitle(x.url); makeCard(type, b.id, x);
    }
    await saveNow(); if (tool !== 'board') await setTool('board'); openBoard(b.id);
    setTimeout(() => { if (cur === b.id) showContent(); }, 80); // Undo: to the Trash, so nothing you changed meanwhile is lost for good
    toast(`Made the board “${title}”`, 'Undo', () => { const c = S.cards[b.id]; if (!c) return; c.trashed = Date.now(); save(); openBoard(isBoardId(at) ? at : was); toast('The board is in the Trash.'); }, 9000); return true;
  }
  const st = toolStore(), info = TOOL_INFO[to]; if (!st) { toast('Outlines, pages and maps aren’t available here yet. A board works.'); return false; }
  const doc = { id: uid(), title: title.slice(0, 200), spaceId: null, tags: [], ...info.fresh() }; let left = 0;
  if (to === 'outline') { const r = draftOutline(d, uid); doc.items = r.items; left = r.left; }
  if (to === 'page') { const r = draftPage(d, uid); doc.blocks = r.blocks; left = r.left; }
  if (to === 'map') { const r = draftMap(d, doc.title, uid); left = r.left; delete r.left; Object.assign(doc, r); }
  const saved = await st.putToolDoc(info.store, doc); if (!saved) { toast('The draft could not be made. Your text is still in the window.'); return false; }
  if (to === 'map') MP.sel = doc.rootId; if (to === 'page') PG.focusId = null;
  await setTool(to); toolDocOpen = saved.id; await renderTool(); toast(`Made the ${info.one} “${doc.title}”.` + more(left), null, null, left ? 15000 : undefined); return true;
}
if (typeof document !== 'undefined' && document.querySelector) { const b = document.querySelector('#makeDraftBtn'); if (b) b.addEventListener('click', () => { $('#moreMenu').hidden = true; openDraft(); }); }
