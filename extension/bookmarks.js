// #171: your browser's bookmarks as link cards. The page asks for the bookmarks permission when you press the button, only reads
// them, and hands the ticked ones to background.js, which saves them like clips. Nothing about your bookmarks is stored here.
const $ = id => document.getElementById(id), NEED = { permissions: ['bookmarks'] }, MAX = 500, NEW = '+new';
const web = u => /^https?:\/\//i.test(u || ''), host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const ask = async (what, args) => { let r; try { r = await chrome.runtime.sendMessage(Object.assign({ to: 'background', do: what }, args)); } catch { throw new Error('The extension was updated. Reload this page, then try again.'); } if (!r || r.error) throw new Error(r ? r.error : 'Something went wrong. Try again.'); return r.ok; };
const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (v == null || v === false) continue; if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k === 'cls' ? 'class' : k, v === true ? '' : v); } n.append(...kids.filter(x => x != null)); return n; };
const arrow = () => { const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', 16); s.setAttribute('height', 16); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', 'M9 6l6 6-6 6'); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', 2); s.append(p); return s; };

let roots = [], all = [], busy = false, lastPick = null;
const picked = new Set(), open = new Set(); // bookmark ids; open folders

/** Folders with web bookmarks somewhere inside. Bookmarklets and the browser's own pages can't be cards, so they are left out. */
function shape(n) {
  if (n.url) return web(n.url) ? { id: n.id, title: n.title || host(n.url), url: n.url } : null;
  const kids = (n.children || []).map(shape).filter(Boolean); if (!kids.length) return null;
  return { id: n.id, title: n.title || 'Bookmarks', kids, links: kids.flatMap(k => k.kids ? k.links : [k]) };
}

/* ---------- the list ---------- */
function linkRow(b, pad) {
  const box = el('input', { type: 'checkbox', 'data-id': b.id, onchange: () => { box.checked ? picked.add(b.id) : picked.delete(b.id); marks(); } });
  return el('div', { cls: 'row' }, pad ? el('span', { cls: 'gap' }) : null, el('label', { title: b.url }, box, el('span', { cls: 't' }, b.title), el('span', { cls: 'h' }, host(b.url))));
}
function folderRow(f) {
  const kids = el('div', { cls: 'kids', role: 'group', 'aria-label': f.title, hidden: !open.has(f.id) }), fill = () => { if (!kids.childElementCount) kids.append(...f.kids.map(k => k.kids ? folderRow(k) : linkRow(k, true))); };
  const box = el('input', { type: 'checkbox', 'data-folder': f.id, onchange: () => { for (const l of f.links) box.checked ? picked.add(l.id) : picked.delete(l.id); marks(); } }); box.folder = f;
  const tw = el('button', { cls: 'tw', type: 'button', 'aria-expanded': String(open.has(f.id)), 'aria-label': 'Open folder ' + f.title, onclick: () => { const on = kids.hidden; on ? open.add(f.id) : open.delete(f.id); fill(); kids.hidden = !on; tw.setAttribute('aria-expanded', String(on)); marks(); } }, arrow());
  if (open.has(f.id)) fill();
  return el('div', {}, el('div', { cls: 'row folder' }, tw, el('label', {}, box, el('span', { cls: 't' }, f.title), el('span', { cls: 'h' }, String(f.links.length)))), kids);
}
function draw() {
  const words = $('find').value.toLowerCase().split(/\s+/).filter(Boolean);
  if (!all.length) $('tree').replaceChildren(el('p', { cls: 'empty' }, 'This browser has no bookmarks for web pages.'));
  else if (!words.length) $('tree').replaceChildren(...roots.map(folderRow));
  else {
    const hits = all.filter(b => { const s = (b.title + ' ' + b.url).toLowerCase(); return words.every(w => s.includes(w)); });
    $('tree').replaceChildren(...hits.slice(0, 300).map(b => linkRow(b)), hits.length ? hits.length > 300 ? el('p', { cls: 'empty' }, `${hits.length - 300} more. Type another word to narrow it down.`) : '' : el('p', { cls: 'empty' }, 'No bookmark has these words.'));
  }
  marks();
}
/** Ticks, half-ticked folders and the button, after any change. */
function marks() {
  for (const b of $('tree').querySelectorAll('input[data-id]')) b.checked = picked.has(b.dataset.id);
  for (const b of $('tree').querySelectorAll('input[data-folder]')) { const n = b.folder.links.filter(l => picked.has(l.id)).length; b.checked = n === b.folder.links.length; b.indeterminate = n > 0 && !b.checked; }
  const n = picked.size, isNew = $('board').value === NEW;
  $('add').textContent = busy ? 'Adding…' : n > 1 ? `Add ${n} bookmarks` : n ? 'Add 1 bookmark' : 'Add';
  $('add').disabled = busy || !n || n > MAX || isNew && !$('newName').value.trim(); $('none').hidden = !n || busy;
  if (n > MAX) say(`${n} are ticked. At most ${MAX} go at a time.`, 'bad'); else if (/ are ticked\. At most/.test($('say').textContent)) say('');
}
function say(text, how = '', ...buttons) { $('say').className = 'say ' + how; $('say').replaceChildren(text, ...buttons); }

/* ---------- the boards ---------- */
function showBoards(list, pick) {
  $('board').replaceChildren(...list.map(b => el('option', { value: b.id }, '\u00a0\u00a0\u00a0'.repeat(b.kind === 'board' ? (b.depth || 0) + 1 : 0) + (b.title || 'Untitled board'))), el('option', { value: NEW }, '+ New board…'));
  $('board').value = list.some(b => b.id === pick) ? pick : 'unsorted'; lastPick = $('board').value; newBoard();
}
function newBoard() { const on = $('board').value === NEW; $('newName').hidden = !on; if (on) $('newName').focus(); else lastPick = $('board').value; marks(); }
async function loadBoards() {
  try { const s = await ask('boards'); if (s.boards) showBoards(s.boards, s.pick && s.pick.id); say(''); }
  catch (e) { say(e.message, 'bad', el('button', { cls: 'link', type: 'button', onclick: () => { say('Looking for your boards…'); loadBoards(); } }, 'Try again')); }
}

async function add() {
  if (busy || $('add').disabled) return; busy = true; say(''); marks();
  try {
    let board = $('board').value;
    if (board === NEW) { const s = await ask('create', { title: $('newName').value.trim(), near: lastPick }); board = s.made; $('newName').value = ''; showBoards(s.boards, board); }
    const r = await ask('addBookmarks', { board, links: all.filter(b => picked.has(b.id)).map(b => ({ url: b.url, title: b.title })) });
    picked.clear();
    const left = r.skipped ? ` ${r.skipped} ${r.skipped > 1 ? 'were' : 'was'} left out, because the same page is on that board already or ticked twice.` : '', go = el('button', { cls: 'link', type: 'button', onclick: () => ask('openBoard', { id: board }).catch(e => say(e.message, 'bad')) }, 'Open the board');
    say(r.ids.length ? `Added ${r.ids.length} to ${r.title}.${left}` : `Nothing new for ${r.title}.${left}`, r.ids.length ? 'good' : '', go, r.ids.length ? el('button', { cls: 'link', type: 'button', onclick: () => undo(r) }, 'Undo') : '');
  } catch (e) { say(e.message, 'bad'); }
  busy = false; marks();
}
async function undo(r) { say('Taking them back…'); try { await ask('undoBookmarks', { ids: r.ids }); say(`Taken back. The ${r.ids.length > 1 ? r.ids.length + ' cards are' : 'card is'} in the Trash in Ideaspace.`); } catch (e) { say(e.message, 'bad'); } }

/* ---------- asking first ---------- */
async function start() {
  const ok = await chrome.permissions.contains(NEED); $('gate').hidden = ok; $('main').hidden = !ok; $('lead').hidden = !ok; if (!ok) return;
  if (!chrome.bookmarks) return location.reload(); // just allowed: an older browser shows them only to a page loaded after that
  roots = (await chrome.bookmarks.getTree()).flatMap(n => n.children || []).map(shape).filter(Boolean); all = roots.flatMap(f => f.links);
  if (roots.length) open.add(roots[0].id); draw(); $('find').focus(); say('Looking for your boards…'); loadBoards();
}
$('allow').addEventListener('click', async () => { if (await chrome.permissions.request(NEED).catch(() => false)) start(); else $('gateSay').textContent = 'Not allowed, so nothing was read. Press the button to be asked again.'; });
$('forget').addEventListener('click', async () => { await chrome.permissions.remove(NEED).catch(() => {}); roots = []; all = []; picked.clear(); $('tree').replaceChildren(); start(); });
$('find').addEventListener('input', draw); $('board').addEventListener('change', newBoard); $('newName').addEventListener('input', marks);
$('newName').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) add(); });
$('add').addEventListener('click', add); $('none').addEventListener('click', () => { picked.clear(); marks(); });
start();
