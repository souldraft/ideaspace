// Ideaspace — the tool switcher (Board · Map · Outline · Page · Slides) and the shell the other four tools open in.
// Board is today's board (canvas, rail, views in ⋯). Map, Outline, Page and Slides have their own documents in their
// own stores (js/model/tools.js, V2Store.toolDocs/putToolDoc); this file lists them, makes new ones, renames them and
// moves them to the Trash. Editors: slides.js (2.4), outline.js (2.6), map.js (2.7), page.js (2.8).
// Loaded as a classic script after views.js. Text from documents only ever goes into textContent / input values.
const TOOL_INFO = {
  map: { store: 'maps', plural: 'Maps', one: 'map', blurb: 'Flows and mind maps.', step: '2.7',
    fresh: () => ({ kind: 'mind', direction: 'right', nodes: {}, edges: [] }), count: d => plural(Object.keys(d.nodes || {}).length, 'idea') },
  outline: { store: 'outlines', plural: 'Outlines', one: 'outline', blurb: 'Drafts, schedules, to-dos and notes.', step: '2.6',
    fresh: () => ({ items: [] }), count: d => plural((d.items || []).length, 'line') },
  page: { store: 'pages', plural: 'Pages', one: 'page', blurb: 'Documents: portfolio, presentation, notes, SOPs.', step: '2.8',
    fresh: () => ({ template: 'blank', props: {}, blocks: [] }), count: d => plural((d.blocks || []).length, 'block') },
  slides: { store: 'decks', plural: 'Slides', one: 'deck', blurb: 'Decks made from your boards, maps, outlines and pages.', step: '2.4',
    fresh: () => ({ size: '16:9', frozen: false, slides: [] }) /* #96: starts empty, so the layout chooser shows */, count: d => plural((d.slides || []).length, 'slide') },
};
/** What each hub says when it has nothing in it yet. */
/* #106: the empty hub leads with "Make a … from this board" when the board you were on has cards */
function fromBoardAction(t) {
  const board = typeof cur !== 'undefined' && cur ? cur : null; // the board you were on (a board card or a space's root)
  const cards = board ? children(board).filter(k => !k.trashed && !['frame', 'draw'].includes(k.type)) : [];
  if (!cards.length) return null;
  const one = { map: 'map', outline: 'outline', page: 'page', slides: 'slide' }[t];
  if (t === 'map' && typeof mapFromBoard === 'function') return { label: 'Make a map from this board', run: () => mapFromBoard() };
  if (t === 'outline' && typeof outlineFromBoard === 'function') return { label: 'Make an outline from this board', run: () => outlineFromBoard() };
  if (t === 'page' && typeof pageFromBoard === 'function') return { label: 'Make a page from this board', run: () => pageFromBoard() };
  if (t === 'slides' && typeof SLIDES_TOOL !== 'undefined' && SLIDES_TOOL && typeof openSendToSlides === 'function') return { label: 'Make a slide from this board', run: () => openSendToSlides(cards.map(k => k.id)) };
  return one ? null : null;
}
const TOOL_EMPTY = {
  map: ['No maps yet', 'A map grows from one central idea: add ideas around it with Tab and Enter.'],
  outline: ['No outlines yet', 'An outline is a list of lines you indent with Tab: a draft, a schedule or notes.'],
  page: ['No pages yet', 'A page is one column of headings, text, lists, pictures and tables.'],
  slides: ['No decks yet', 'A deck is a set of slides to present: make one here, or send cards from a board.'],
};
let tool = 'board', toolDocOpen = null;
const toolStore = () => (typeof store !== 'undefined' && store.tools && typeof store.tools.toolDocs === 'function') ? store.tools : null;

function markTool() {
  document.querySelectorAll('#viewSwitch .ttab').forEach(b => { const on = b.dataset.toolTab === tool; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
}
/* #67: a tool change happens at once, then the new work area fades in from 8px on the side of the tab you moved to
   (--dur-4); the header and the rail never move. Reduced motion: no movement. (A view transition was tried and
   dropped: Chrome sends clicks made during one to the page root, so they are lost. See decision 004.) */
const TOOL_ORDER = ['board', 'map', 'outline', 'page', 'slides'];
async function screenChange(dir, update) {
  const r = await update();
  // #105: #toolView itself stays fully opaque from the first frame (a see-through fade let the board show through);
  // only its content moves in. Back on the board, #toolView is already hidden and the board area fades in.
  const tv = $('#toolView');
  screenIn(document.body.classList.contains('toolmode') ? (tv.querySelector(':scope > .tvwrap') || tv.firstElementChild) : $('#wrap'), dir === 'prev' ? -8 : 8);
  return r;
}
/** Switch tool. Board: back to the canvas (and out of any board view). Others: their document list. */
function setTool(t) {
  if (t === tool || (t !== 'board' && !TOOL_INFO[t])) return setToolNow(t);
  return screenChange(TOOL_ORDER.indexOf(t) > TOOL_ORDER.indexOf(tool) ? 'next' : 'prev', () => setToolNow(t));
}
async function setToolNow(t) {
  if (t !== 'board' && !TOOL_INFO[t]) return;
  if (typeof closeBoards === 'function') closeBoards(); // #187
  const tv = $('#toolView');
  if (lastToolDoc) { await flushEditor(lastToolDoc.tool); await dropIfEmpty(); } // leaving a document for another tool
  if (t === 'board') {
    const was = tool; tool = 'board'; toolDocOpen = null;
    document.body.classList.remove('toolmode'); tv.hidden = true; tv.innerHTML = '';
    if (typeof refreshBacklinks === 'function') await refreshBacklinks();
    if (was === 'board' && typeof currentView === 'function' && currentView() !== 'board') await setView('board'); // Board tab = back to the canvas
    else if (was !== 'board') { backToBoard(); drawMinimap(); }
    toolBarState(); updUndo(); return markTool();
  }
  if (typeof currentView === 'function' && currentView() !== 'board') await setView('board');
  if (burst || saveTimer) saveNow(); // nothing typed on the board is left unsaved
  select(null); setMsel([]); document.querySelectorAll('.pop').forEach(p => p.remove()); $('#moreMenu').hidden = true;
  if (tool === 'board') leaveBoard();
  tool = t; toolDocOpen = null;
  document.body.classList.add('toolmode');
  markTool(); await renderTool(); toolBarState();
}

const fmtWhen = ts => { if (!ts) return ''; const d = new Date(ts), now = new Date(); return d.toDateString() === now.toDateString() ? 'today, ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString(); };

/* #180: drawing waits for the saved documents, so it can be asked for again meanwhile. Only the last one asked for draws, and the
   page on screen stays until then; whoever asked earlier waits for that one. Two at once cleared each other's page. */
let rtNo = 0, rtLast = null;
function renderTool() { const no = ++rtNo, p = drawTool(no); if (no === rtNo) rtLast = p; return p; }
async function drawTool(no) {
  const info = TOOL_INFO[tool], tv = $('#toolView'); if (!info) return;
  const st = toolStore(), a = document.activeElement; if (a && tv.contains(a)) a.blur(); // what was being typed is handed over first
  const late = () => no !== rtNo;
  let docs = [];
  if (st) {
    if (!toolDocOpen && lastToolDoc) await dropIfEmpty(); // back to the list: an empty document you just left goes
    docs = autoDocs(info.store, await st.toolDocs(info.store));
    if (late()) return rtLast; if (TOOL_INFO[tool] !== info) return; // the board was opened meanwhile
  }
  const keep = tv.scrollTop;
  // #117: remember where we come from, so an open grows from its tile and a back shrinks to it
  const prevWrap = tv.querySelector(':scope > .tvwrap'), prevDoc = prevWrap && prevWrap.dataset.doc || null;
  const fromTile = toolDocOpen && prevWrap && !prevDoc && prevWrap.querySelector(`.tvcard[data-doc="${CSS.escape(toolDocOpen)}"]`);
  const fromRect = fromTile && fromTile.getBoundingClientRect(), prevTool = tv.dataset.tool;
  tv.dataset.tool = tool;
  tv.hidden = false; tv.innerHTML = '';
  const wrap = h('div', { class: 'tvwrap' }); tv.append(wrap);
  if (!st) {
    wrap.append(h('div', { class: 'tvhead' }, h('div', {}, h('h1', { class: 'tvtitle' }, info.plural), h('p', { class: 'tvblurb' }, info.blurb))),
      h('div', { class: 'tvempty' }, h('b', {}, 'Not available here yet'), h('p', {}, 'This tool keeps its documents in the browser’s storage, which isn’t in use here (the Windows app, or a browser that blocks it). It comes to the Windows app in a later update.')));
    return;
  }
  if (toolDocOpen) { const d = docs.find(x => x.id === toolDocOpen); if (d) { lastToolDoc = { tool, store: info.store, id: d.id }; if (typeof noteOpened === 'function') noteOpened(tool, d.id);
    wrap.dataset.doc = d.id; const r = await renderToolDoc(wrap, info, d);
    if (fromRect && typeof tileGrow === 'function') tileGrow(fromRect, tv.getBoundingClientRect(), wrap, 'open'); // #117
    return r; } toolDocOpen = null; }
  docs.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  wrap.append(h('div', { class: 'tvhead' },
    h('div', {}, h('h1', { class: 'tvtitle' }, info.plural), h('p', { class: 'tvblurb' }, info.blurb)),
    docs.length ? h('div', { class: 'tvheadacts' }, tool !== 'slides' ? h('button', { class: 'btn tvdraft', type: 'button', onclick: () => openDraft() }, 'From pasted text…') : null, h('button', { class: 'btn pri tvnew', type: 'button', onclick: () => newToolDoc() }, '＋ New ' + info.one)) : null)); // #106: empty → only the start buttons below
  if (!docs.length) {
    const E = TOOL_EMPTY[tool], from = fromBoardAction(tool);
    wrap.append(h('div', { class: 'tvempty' }, emptyArt(tool), h('b', {}, E[0]), h('p', {}, tool === 'slides' && !SLIDES_TOOL ? 'Slides you made on a board are on that board: open them from Board → ⋯ → Slides.' : E[1]),
      h('div', { class: 'tvemptyacts' },
        from ? h('button', { class: 'btn pri tvfromboard', type: 'button', onclick: from.run }, from.label) : null,
        h('button', { class: 'btn tvemptynew' + (from ? '' : ' pri'), type: 'button', onclick: () => newToolDoc() }, 'Start an empty ' + info.one),
        tool !== 'slides' ? h('button', { class: 'btn tvdraft', type: 'button', onclick: () => openDraft() }, 'From pasted text…') : null)));
  } else {
    wrap.append(h('div', { class: 'tvgrid', role: 'list' }, ...docs.map(d => h('div', { class: 'tvcard', role: 'listitem', 'data-doc': d.id },
      h('button', { class: 'tvopen', type: 'button', onclick: () => { toolDocOpen = d.id; return renderTool(); } }, // #117: grows from this tile
        h('b', {}, d.title || 'Untitled'), h('span', {}, info.count(d) + ' · edited ' + fmtWhen(d.updatedAt))),
      h('button', { class: 'tvmore', type: 'button', title: 'Rename or move to Trash', 'aria-label': `More for ${d.title || 'Untitled'}`, onclick: e => toolDocMenu(d, e.currentTarget) }, '⋯')))));
  }
  tv.scrollTop = keep;
  if (prevDoc && prevTool === tool && typeof tileGrow === 'function') { // #117: back from a document shrinks it into its tile
    const tile = wrap.querySelector(`.tvcard[data-doc="${CSS.escape(prevDoc)}"]`);
    if (tile) tileGrow(tile.getBoundingClientRect(), tv.getBoundingClientRect(), wrap, 'close');
  }
}

function renderToolDoc(wrap, info, d) {
  if (tool === 'slides' && typeof renderDeck === 'function' && SLIDES_TOOL) return renderDeck(wrap, d);
  if (tool === 'outline' && typeof renderOutlineDoc === 'function') return renderOutlineDoc(wrap, d);
  if (tool === 'page' && typeof renderPageDoc === 'function') return renderPageDoc(wrap, d);
  if (tool === 'map' && typeof renderMapDoc === 'function' && store.v2api && store.v2api.tree) return renderMapDoc(wrap, d);
  const title = h('input', { class: 'tvdoctitle', value: d.title || '', placeholder: 'Untitled', maxLength: 200, 'aria-label': 'Title' });
  let t = 0; title.addEventListener('input', () => { clearTimeout(t); t = setTimeout(async () => { const n = await toolStore().putToolDoc(info.store, { ...d, title: title.value }); if (n) Object.assign(d, n); }, 400); });
  title.addEventListener('keydown', e => { if (e.key === 'Enter') title.blur(); });
  wrap.append(
    h('button', { class: 'tvback', type: 'button', onclick: () => { toolDocOpen = null; renderTool(); } }, ...il('arrowL', 'All ' + info.plural.toLowerCase())),
    title,
    h('p', { class: 'tvblurb' }, info.count(d) + ' · edited ' + fmtWhen(d.updatedAt)),
    h('div', { class: 'tvsoon' }, h('b', {}, `This ${info.one} can’t be opened here`),
      h('p', {}, `It is saved on this device. Open Ideaspace in a browser that allows its storage (Chrome, Edge or Firefox) to edit it.`)),
    h('div', { class: 'tvactions' }, h('button', { class: 'btn', type: 'button', onclick: () => trashToolDoc(d) }, il('trash', 'Move to Trash'))));
  title.focus();
}

/* Empty documents aren't kept: a map, outline, page or deck you leave with no title and nothing in it is removed
   (for good: there is nothing to bring back). Checked on the copy the editor has, after its last save. */
let lastToolDoc = null; // { tool, store, id } of the document open in an editor
const txt = s => !!String(s == null ? '' : s).trim();
function toolDocEmpty(t, d) {
  if (!d || txt(d.title)) return false;
  if (t === 'map') return !Object.values(d.nodes || {}).some(n => txt(n.text) || txt(n.note) || n.link) && !(d.labels || []).some(l => txt(l.text)) && !(d.ink || []).length;
  if (t === 'outline') return !(d.items || []).some(i => txt(i.text));
  if (t === 'page') return !(d.blocks || []).some(b => {
    if ((b.notes || []).length || (b.mentions || []).length) return true;
    if (['h1', 'h2', 'h3', 'p', 'quote', 'callout', 'sticky', 'code'].includes(b.type)) return txt(b.text);
    if (b.type === 'list') return (b.items || []).some(txt);
    if (b.type === 'todo') return (b.items || []).some(i => txt(i.t));
    if (b.type === 'columns') return (b.cols || []).some(txt);
    return true; }); // a picture, table, divider, link or embed is something
  if (t === 'slides') return !(d.slides || []).some(s => txt(s.title) || txt(s.notes) || (s.items || []).length);
  return false;
}
const editorDoc = t => ({ map: () => typeof MP !== 'undefined' && MP.doc, outline: () => typeof OL !== 'undefined' && OL.doc, page: () => typeof PG !== 'undefined' && PG.doc, slides: () => typeof DK !== 'undefined' && DK.deck }[t] || (() => null))();
async function flushEditor(t) { // the editor's pending save, now
  try {
    if (t === 'map') { if (MP.editing) mpCommit(false); if (MP.saveT) await mpSave(); } // #159: also an idea box nothing was typed in; Chrome's blur would save it later
    if (t === 'outline' && OL.saveT) await olSave();
    if (t === 'page' && PG.saveT) await pgSave();
    if (t === 'slides' && DK.saveT) await saveDeck();
  } catch {}
}
async function dropIfEmpty() {
  const L = lastToolDoc; lastToolDoc = null; const st = toolStore(); if (!L || !st) return false;
  const mem = editorDoc(L.tool), d = mem && mem.id === L.id ? mem : await st.toolDoc(L.store, L.id);
  if (!d || d.deletedAt || !toolDocEmpty(L.tool, d)) return false;
  const ed = { map: () => MP, outline: () => OL, page: () => PG, slides: () => DK }[L.tool](); if (mem === d) { clearTimeout(ed.saveT); ed.saveT = 0; } // #159: no save still waiting may bring it back
  await st.deleteToolDoc(L.store, L.id, { forever: true }); return true;
}
async function newToolDoc() {
  const info = TOOL_INFO[tool], st = toolStore(); if (!info || !st) return;
  const d = await st.putToolDoc(info.store, { id: uid(), title: '', spaceId: null, tags: [], ...info.fresh() });
  if (!d) return toast('That could not be made.');
  toolDocOpen = d.id; await renderTool();
}
function toolDocMenu(d, anchor) {
  const info = TOOL_INFO[tool];
  const pop = popover(anchor, h('div', { class: 'menu tvmenu', role: 'menu' },
    h('button', { class: 'mitem', role: 'menuitem', onclick: async () => { pop.remove(); const v = await ask('Rename', 'Title', d.title || ''); if (v == null) return; if (await toolStore().putToolDoc(info.store, { ...d, title: v })) AUTO.failed.delete(info.store + ' ' + d.id); renderTool(); } }, il('edit', 'Rename')),
    typeof togglePin === 'function' ? h('button', { class: 'mitem', role: 'menuitem', onclick: () => { pop.remove(); togglePin(tool, d.id, d.title || 'Untitled'); } }, il('pin', isPinned(tool, d.id) ? 'Unpin from Home' : 'Pin to Home')) : null,
    h('button', { class: 'mitem', role: 'menuitem', onclick: () => { pop.remove(); trashToolDoc(d); } }, il('trash', 'Move to Trash'))));
  const f = pop.querySelector('button'); f && f.focus();
}
async function trashToolDoc(d) {
  const info = TOOL_INFO[tool], st = toolStore(); if (!st) return;
  await st.deleteToolDoc(info.store, d.id); toolDocOpen = null; await renderTool();
  toast(`${info.one[0].toUpperCase() + info.one.slice(1)} moved to Trash`, 'Undo', async () => { const cur2 = await st.toolDoc(info.store, d.id); if (cur2) { const { deletedAt, ...rest } = cur2; await st.putToolDoc(info.store, rest); } renderTool(); }, 8000);
}

document.querySelectorAll('#viewSwitch .ttab').forEach(b => b.addEventListener('click', () => setTool(b.dataset.toolTab)));

/* The top bar is the same on every screen (#17), so the tabs never move. In Map, Outline, Page and Slides:
   Undo / Redo undo the open document; Present plays the open deck (Slides); Share links are for boards, and
   the button says so. The Board's own handlers run only on the Board. */
const TOOL_HIST = { map: [() => MP, w => mpHistory(w)], outline: [() => OL, w => olHistory(w)], page: [() => PG, w => pgHistory(w)], slides: [() => DK, w => deckHistory(w)] };
function toolHist() { const t = TOOL_HIST[tool]; if (!t || !toolDocOpen) return null; try { const st = t[0](); return st && st.root ? { st, go: t[1] } : null; } catch { return null; } }
const TB_TITLES = { share: $('#shareBtn').title, present: $('#presentBtn').title };
function toolBarState() {
  $('#shareBtn').title = tool === 'board' ? TB_TITLES.share : 'Share links are for boards: go to Board to share one';
  $('#presentBtn').title = tool === 'board' ? TB_TITLES.present : tool === 'slides' ? 'Present this deck from the current slide' : 'Present plays a deck: open one in Slides';
  if (tool === 'board') { $('#shareBtn').classList.remove('tboff'); $('#presentBtn').classList.remove('tboff'); $('#shareBtn').removeAttribute('aria-disabled'); $('#presentBtn').removeAttribute('aria-disabled'); return; }
  const th = toolHist(), u = $('#undoBtn'), r = $('#redoBtn');
  u.disabled = !(th && th.st.undo.length); r.disabled = !(th && th.st.redo.length);
  const canPresent = tool === 'slides' && toolDocOpen && typeof DK !== 'undefined' && DK.deck && DK.deck.slides.length;
  $('#presentBtn').classList.toggle('tboff', !canPresent); $('#presentBtn').setAttribute('aria-disabled', String(!canPresent));
  if (!canPresent) $('#presentBtn').title = tool === 'slides' && toolDocOpen ? 'Add a slide to present' : 'Present plays a deck: open one with slides in Slides'; // #108: say why
  $('#shareBtn').classList.add('tboff'); $('#shareBtn').setAttribute('aria-disabled', 'true');
}
{ const boardUpd = updUndo; updUndo = function () { if (tool !== 'board') return toolBarState(); return boardUpd.apply(this, arguments); }; }
window.addEventListener('click', e => {
  if (tool === 'board') return;
  const b = e.target.closest && e.target.closest('#undoBtn, #redoBtn, #shareBtn, #presentBtn'); if (!b) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (b.id === 'undoBtn' || b.id === 'redoBtn') { const th = toolHist(); if (th) th.go(b.id === 'undoBtn' ? 'undo' : 'redo'); }
  else if (b.id === 'presentBtn') {
    if (tool === 'slides' && toolDocOpen && DK.deck && DK.deck.slides.length) presentDeck(DK.deck, DK.slide);
    else toast(tool === 'slides' ? (toolDocOpen ? 'Add a slide first, then Present.' : 'Open a deck to present it.') : 'Present plays a deck or a board’s slides. Open one in Slides, or go to Board.');
  } else toast('Share links are for boards. Go to Board to share one; this ' + TOOL_INFO[tool].one + ' can go in a deck with Send to Slides.');
  toolBarState();
}, true);
{ const rt = renderTool; renderTool = async function () { const r = await rt.apply(this, arguments); toolBarState(); return r; }; }
['pointerup', 'keyup', 'input'].forEach(ev => document.addEventListener(ev, () => { if (tool !== 'board') setTimeout(toolBarState, 0); }, true));
document.addEventListener('keydown', e => {
  if (!document.body.classList.contains('toolmode') || document.querySelector('.modal-bg, .pop:not(.closing), #dkpresent')) return;
  if (tool === 'slides' && toolDocOpen && typeof deckKey === 'function' && deckKey(e)) return;
  // map: tool letters and Esc (put the tool down / let go of a picked object) also work when focus is outside the map
  if (tool === 'page' && toolDocOpen && typeof pgRailKey === 'function' && pgRailKey(e)) return;
  if (tool === 'map' && toolDocOpen && typeof mpRailKey === 'function' && MP.root && !MP.root.contains(e.target)) mpRailKey(e);
  if (e.defaultPrevented) return;
  if (e.key === 'Escape' && toolDocOpen && !(e.target.closest && e.target.closest('input, textarea'))) { e.preventDefault(); toolDocOpen = null; renderTool(); }
});
