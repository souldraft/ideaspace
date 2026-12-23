// Ideaspace — Recent and Pinned on Home (#87, decision 011). Home (the logo) lists what you pinned, then the last
// 8 things you opened: boards, maps, outlines, pages and decks, each with a small preview and "opened 2h ago".
// Kept in this browser only (localStorage), like the old board-only Recent list, which it reads once to start.
// Pin and unpin from Home itself, a board card's right-click menu, a document's ⋯ menu, or the command palette.
const RA_KEY = 'ideaspace.recentAll', PIN_KEY = 'ideaspace.pinned', RA_MAX = 30;
const RA_KIND = { board: ['Board', '▦'], map: ['Map', '🧠'], outline: ['Outline', '☰'], page: ['Page', '📄'], slides: ['Deck', '🎞'] };
const raRead = k => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return Array.isArray(v) ? v.filter(x => x && RA_KIND[x.k] && typeof x.id === 'string') : null; } catch { return null; } };
function recentAll() {
  let r = raRead(RA_KEY);
  if (!r) { // first time: start from the old list of boards (no times known)
    let old = []; try { old = JSON.parse(localStorage.getItem(typeof RECENT_KEY !== 'undefined' ? RECENT_KEY : 'ideaspace.recent') || '[]'); } catch {}
    r = (Array.isArray(old) ? old : []).filter(x => typeof x === 'string').map(id => ({ k: 'board', id, at: 0 }));
  }
  return r;
}
/** Remember that a board or document was opened just now (most recent first, each once). */
function noteOpened(k, id) {
  if (!id || id === 'unsorted' || !RA_KIND[k]) return;
  try { const r = recentAll().filter(x => !(x.k === k && x.id === id)); r.unshift({ k, id, at: Date.now() }); localStorage.setItem(RA_KEY, JSON.stringify(r.slice(0, RA_MAX))); } catch {}
}
const pinnedAll = () => raRead(PIN_KEY) || [];
const isPinned = (k, id) => pinnedAll().some(x => x.k === k && x.id === id);
function setPinned(k, id, on) {
  const r = pinnedAll().filter(x => !(x.k === k && x.id === id));
  if (on) r.unshift({ k, id, at: Date.now() });
  try { localStorage.setItem(PIN_KEY, JSON.stringify(r.slice(0, 24))); } catch {}
  return on;
}
function togglePin(k, id, name) {
  const on = setPinned(k, id, !isPinned(k, id));
  toast(on ? `Pinned “${name || 'it'}” to Home` : `Unpinned “${name || 'it'}” from Home`);
  if (document.getElementById('startScreen')) refreshHomeLists();
  return on;
}
/** "just now", "5 min ago", "2h ago", "yesterday", "3 days ago", then the date. */
function agoText(at) {
  if (!at) return 'opened earlier';
  const s = Math.max(0, (Date.now() - at) / 1000);
  if (s < 60) return 'opened just now';
  if (s < 3600) return `opened ${Math.round(s / 60)} min ago`;
  if (s < 86400) return `opened ${Math.round(s / 3600)}h ago`;
  if (s < 172800) return 'opened yesterday';
  if (s < 604800) return `opened ${Math.floor(s / 86400)} days ago`;
  return 'opened ' + new Date(at).toLocaleDateString([], { day: 'numeric', month: 'short' });
}
/** Titles and counts of the tool documents, read from storage (maps, outlines, pages, decks). */
async function raToolDocs() {
  const st = typeof toolStore === 'function' && toolStore(), out = {};
  if (!st || typeof TOOL_INFO === 'undefined') return out;
  for (const k of ['map', 'outline', 'page', 'slides']) {
    try { (await st.toolDocs(TOOL_INFO[k].store)).forEach(d => { out[k + ':' + d.id] = { title: d.title || 'Untitled', count: TOOL_INFO[k].count(d) }; }); } catch {}
  }
  return out;
}
/** Resolve an entry to what Home shows, or null when it is gone (deleted, in the Trash). */
function raItem(x, docs) {
  if (x.k === 'board') {
    const sp = typeof spaceById === 'function' && spaceById(x.id), c = S.cards[x.id];
    if (!sp && !(c && c.type === 'board' && alive(c))) return null;
    return { ...x, title: boardTitle(x.id), sub: sp ? 'Space · ' + countText(x.id) : 'Board · ' + countText(x.id), preview: sp ? null : c };
  }
  const d = docs[x.k + ':' + x.id]; if (!d) return null;
  return { ...x, title: d.title, sub: RA_KIND[x.k][0] + ' · ' + d.count };
}
function openRecent(x) {
  closeStart();
  if (x.k === 'board') return openBoard(x.id);
  if (x.k === 'slides' && typeof openDeckAt === 'function') return openDeckAt(x.id, 0);
  (async () => { await setTool(x.k); toolDocOpen = x.id; await renderTool(); })();
}
function homeRow(it, pinned) {
  const tile = it.preview && typeof boardPreview === 'function' ? boardPreview(it.preview) : h('div', { class: 'tile hmtile', 'aria-hidden': 'true' }, it.k === 'board' ? '🗂' : RA_KIND[it.k][1]);
  tile.removeAttribute('title');
  const pin = h('button', { class: 'hmpin' + (pinned ? ' on' : ''), type: 'button', 'aria-pressed': String(!!pinned), title: pinned ? 'Unpin from Home' : 'Pin to Home', 'aria-label': (pinned ? 'Unpin ' : 'Pin ') + it.title,
    onclick: e => { e.stopPropagation(); togglePin(it.k, it.id, it.title); } }, pinned ? '★' : '☆');
  return h('div', { class: 'hmrow', role: 'listitem', dataset: { k: it.k, id: it.id } },
    h('button', { class: 'strow hmopen', type: 'button', onclick: () => openRecent(it) },
      h('span', { class: 'hmprev' }, tile),
      h('span', { class: 'stt' }, it.title, h('small', {}, it.sub + (it.at || !pinned ? ' · ' + agoText(it.at) : '')))),
    pin);
}
/** Fill Home's Pinned and Recent lists (the start screen calls this; it fills in once the documents are read). */
let RA_DOCS = {};
async function refreshHomeLists() {
  if (!document.querySelector('#startScreen .hmlists')) return;
  drawHome(RA_DOCS); // boards at once (and the documents as last read), then again with the documents fresh
  RA_DOCS = await raToolDocs(); drawHome(RA_DOCS);
}
function drawHome(docs) {
  const box = document.querySelector('#startScreen .hmlists'); if (!box) return;
  const opened = new Map(recentAll().map(x => [x.k + ':' + x.id, x.at]));
  const pins = pinnedAll().map(x => raItem({ ...x, at: opened.get(x.k + ':' + x.id) || 0 }, docs)).filter(Boolean);
  const pinKeys = new Set(pins.map(x => x.k + ':' + x.id));
  let rec = recentAll().filter(x => !pinKeys.has(x.k + ':' + x.id)).map(x => raItem(x, docs)).filter(Boolean);
  if (rec.length < 8 && S.spaces) S.spaces.forEach(sp => { if (!pinKeys.has('board:' + sp.id) && !rec.some(x => x.id === sp.id)) { const it = raItem({ k: 'board', id: sp.id, at: 0 }, docs); it && rec.push(it); } });
  rec = rec.slice(0, 8);
  box.replaceChildren(...[ // replaceChildren() would write a missing part as "null"
    pins.length ? h('h2', {}, 'Pinned') : null,
    pins.length ? h('div', { class: 'strecent hmlist hmpinned', role: 'list', 'aria-label': 'Pinned' }, ...pins.map(it => homeRow(it, true))) : null,
    h('h2', {}, 'Recent'),
    rec.length ? h('div', { class: 'strecent hmlist hmrecent', role: 'list', 'aria-label': 'Recent' }, ...rec.map(it => homeRow(it, false))) : h('p', { class: 'muted' }, 'Boards and documents you open show here.')].filter(Boolean));
}
/** Palette: pin (or unpin) the board or document you're looking at. */
function pinHere() {
  if (tool !== 'board' && toolDocOpen) {
    const t = document.querySelector('#toolView input.tvdoctitle, #toolView [contenteditable].tvdoctitle, #toolView .tvdoctitle');
    return togglePin(tool, toolDocOpen, (t && (t.value || t.textContent)) || 'this ' + RA_KIND[tool][0].toLowerCase());
  }
  if (tool !== 'board') return toast('Open a ' + RA_KIND[tool][0].toLowerCase() + ' first, then pin it');
  return togglePin('board', cur, boardTitle(cur));
}
