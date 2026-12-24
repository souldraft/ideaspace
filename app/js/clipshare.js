// Ideaspace — clips from the browser extension into a live session (#137, decision 017). Loaded after collab.js.
// The extension's hidden page and this tab are the same website in the same browser, so they can talk over a
// BroadcastChannel. This tab answers only while it is in a live session. A guest's clip is not added: it goes through
// the session's own sealed connection (coSend) to the owner as a suggestion, and the owner accepts or rejects it.
// Viewers can't send. Everything received goes through sanitizeCard and is shown as text only.
const CLIP_FIELDS = ['type', 'url', 'title', 'text', 'desc', 'img', 'src', 'source', 'site', 'author', 'published', 'clipped', 'pv'];
const CLIP_WAIT_MAX = 20; // suggestions waiting for the owner, per session
const clipWaiting = new Map(); // guest: suggestion id -> answer to the extension

/** Only the fields a clip has, checked like a card from an opened file. */
function clipClean(c, board) {
  if (!c || typeof c !== 'object' || !['link', 'image', 'note'].includes(c.type)) return null;
  const x = { id: uid(), board, x: 0, y: 0 };
  for (const k of CLIP_FIELDS) if (['string', 'number'].includes(typeof c[k])) x[k] = typeof c[k] === 'string' ? c[k].slice(0, 6000) : c[k];
  const out = sanitizeCard(x); if (!out || (out.type === 'link' && !out.url) || (out.type === 'image' && !out.src)) return null;
  delete out.id; delete out.board; delete out.x; delete out.y; return out;
}
/** The shared boards, for the extension's list. Guests see the names without “· live”. */
function clipBoards() {
  const out = [];
  for (const r of coRoots()) {
    out.push({ id: r, title: spaceById(r).name.replace(/ · live$/, ''), kind: 'space', depth: 0 });
    for (const b of boardTree(null, r)) out.push({ id: b.id, title: b.title, kind: 'board', depth: b.depth, icon: S.cards[b.id].icon || '', color: S.cards[b.id].color || '' });
  }
  return out;
}
const clipChannel = !SAVE_MODE && 'BroadcastChannel' in window ? new BroadcastChannel('ideaspace-clip') : null;
if (clipChannel) clipChannel.onmessage = e => {
  const m = e.data, s = CO.s; if (!m || typeof m.q !== 'string' || !s || s.state !== 'in') return;
  const answer = o => clipChannel.postMessage(Object.assign({ re: m.q }, o));
  if (m.t === 'who') return answer({ live: { role: s.role, viewer: !!s.viewer, host: s.role === 'host' ? s.name : s.hostName, boards: clipBoards() } });
  if (m.t === 'suggest' && s.role === 'guest') {
    if (s.viewer) return answer({ error: 'viewer' });
    if (!coShared().has(m.board)) return answer({ error: 'no-board' });
    const cards = (Array.isArray(m.cards) ? m.cards : []).slice(0, 10).map(c => clipClean(c, m.board)).filter(Boolean); if (!cards.length) return answer({ error: 'empty' });
    const id = uid(), t = setTimeout(() => { clipWaiting.delete(id); answer({ error: 'no-session' }); }, 8000);
    clipWaiting.set(id, r => { clearTimeout(t); answer(r === 'got' ? { title: boardTitle(m.board), host: s.hostName } : { error: r }); });
    coSend(s.hostId, { k: 'suggest', id, board: coToHost(m.board), cards });
  }
};

/** Host: a guest sent clips. Called by coHandle for people who are in; p is the sender. */
function clipSuggested(p, m) {
  const s = CO.s, say = r => coSend(p.id, { k: 'suggested', id: m.id, r }); if (typeof m.id !== 'string' || m.id.length > 40) return;
  if (p.role !== 'editor') return say('viewer');
  if (typeof m.board !== 'string' || !coShared().has(m.board)) return say('no-board');
  const list = s.suggestions = s.suggestions || []; if (list.some(x => x.id === m.id && x.from === p.id)) return;
  const cards = (Array.isArray(m.cards) ? m.cards : []).slice(0, 10).map(c => clipClean(c, m.board)).filter(Boolean); if (!cards.length) return say('empty');
  if (list.length >= CLIP_WAIT_MAX) return say('too-many');
  list.push({ id: m.id, from: p.id, token: p.token, name: p.name, color: p.color, board: m.board, cards }); say('got'); clipSuggestUi();
}
/** Guest: what the owner's side said. */
function clipAnswered(m) {
  if (m.r === 'yes' || m.r === 'no') { const w = CO.s ? CO.s.hostName : 'The owner'; return toast(m.r === 'yes' ? `${w} added your clip` : `${w} didn’t add your clip`); }
  const w = clipWaiting.get(m.id); if (w) { clipWaiting.delete(m.id); w(['got', 'viewer', 'no-board', 'too-many', 'empty'].includes(m.r) ? m.r : 'no-session'); }
}
/** Host: “Suggested by <name>”, one at a time, in the corner. Nothing is added until you say so. */
function clipSuggestUi() {
  const s = CO.s, list = s && s.suggestions || [], x = list[0]; let box = document.getElementById('clipSuggest');
  if (!x || !coLive()) { if (box) box.remove(); return; }
  if (box && box.dataset.id === x.id) { box.querySelector('.clipmore').textContent = list.length > 1 ? `${list.length - 1} more waiting` : ''; return; }
  const kept = box && box.contains(document.activeElement); if (box) box.remove();
  const end = yes => {
    if (CO.s !== s || !list.includes(x)) return; list.splice(list.indexOf(x), 1);
    if (yes && !coShared().has(x.board)) { yes = false; toast('That board is no longer shared, so the clip was not added.'); }
    if (yes) { checkpoint(); for (const c of x.cards) makeCard(c.type, x.board, Object.assign({}, c, { byColor: x.color })); save(); if (cur === x.board) render(); toast(`Added to ${boardTitle(x.board)}`, 'Undo', undo); }
    const p = [...s.peers.values()].find(q => q.token === x.token && q.state === 'in'); if (p) coSend(p.id, { k: 'suggested', id: x.id, r: yes ? 'yes' : 'no' }); // also after they reconnected
    clipSuggestUi(); };
  const no = h('button', { class: 'btn', type: 'button', onclick: () => end(false) }, 'Reject'), ok = h('button', { class: 'btn pri', type: 'button', onclick: () => end(true) }, 'Accept');
  box = h('div', { id: 'clipSuggest', class: 'coknock clipsug', role: 'dialog', 'aria-label': `Suggested by ${x.name}`, 'data-id': x.id },
    h('p', {}, h('span', { class: 'codot', style: 'background:' + (CO_COLORS.includes(x.color) ? x.color : CO_COLORS[0]), 'aria-hidden': 'true' }), ' Suggested by ', h('b', {}, x.name)),
    h('ul', {}, ...x.cards.slice(0, 3).map(c => h('li', {}, h('b', {}, (c.title || c.text || c.url || c.source || 'Picture').slice(0, 140)), c.url || c.source ? h('small', {}, hostOf(c.url || c.source)) : null)), x.cards.length > 3 ? h('li', {}, `and ${x.cards.length - 3} more`) : null),
    h('p', { class: 'muted' }, `For the board “${boardTitle(x.board)}”`),
    h('div', { class: 'mact' }, h('span', { class: 'clipmore muted' }, list.length > 1 ? `${list.length - 1} more waiting` : ''), no, ok));
  document.body.append(box); toastSay(`${x.name} suggests a clip`); if (kept) ok.focus();
}
/** Tell a screen reader without taking the focus away from what you are doing. */
function toastSay(t) { let n = document.getElementById('clipSay'); if (!n) { n = h('div', { id: 'clipSay', class: 'sr-only', role: 'status' }); document.body.append(n); } n.textContent = t; }
