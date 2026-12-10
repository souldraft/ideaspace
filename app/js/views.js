// Ideaspace — the view switcher (Board · Map · Outline · Slides · Page) and the Map and Outline views.
// Views never change content by themselves: they read the board's nodes from the model (js/ops engine) and lay
// them out (js/layout/tree.js). Edits made in a view (typing, a new card, "Keep this layout") change the board like
// any other edit, so they can be undone. Loaded as a classic script; the layout module comes through js/bridge.js.
let altMode = null;                       // 'map' | 'outline' | null
let mapDirection = localStorage.getItem('ideaspace.mapDirection') === 'down' ? 'down' : 'right';
const outlineClosed = new Map();          // board id -> Set of collapsed node ids (for this visit)

function currentView() { return pageMode ? 'page' : altMode || (slidesOpen ? 'slides' : 'board'); }
function markView() {
  const v = currentView();
  document.querySelectorAll('#viewSwitch .vbtn').forEach(b => { const on = b.dataset.view === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
}
const viewsReady = () => !!(ENGINE && store.v2api && store.v2api.tree);

async function setView(v) {
  if ((v === 'map' || v === 'outline') && !viewsReady()) { toast('This view isn’t available in this browser.'); return markView(); }
  if (v !== 'page' && pageMode) togglePage(false);
  if (v !== 'map' && v !== 'outline' && altMode) closeAlt();
  if (v === 'slides') { if (!slidesOpen) toggleSlides(true); } else if (slidesOpen) toggleSlides(false);
  if (v === 'page' && !pageMode) togglePage(true);
  if (v === 'map' || v === 'outline') { select(null); setMsel([]); altMode = v; document.body.classList.add('altmode'); await renderAlt(); }
  markView(); drawMinimap();
}
function closeAlt() { altMode = null; document.body.classList.remove('altmode'); const av = $('#altView'); av.hidden = true; av.innerHTML = ''; }

/** Size of a card on the board (measured when it is on the page). */
function sizeOnBoard(id) {
  const c = S.cards[id], r = rectOf(id);
  return { w: (r && r.w) || (c && c.w) || 240, h: (c && c.h) || (r && r.h) || (typeof EST_H !== 'undefined' && c && EST_H[c.type]) || 120 };
}
/** This board's nodes and lines from the model, after any pending save (the model moves at save points). */
async function boardModel() {
  if (burst || saveTimer) saveNow();
  await saveChain;
  const nodes = [...ENGINE.model.nodes.values()].filter(n => n.boardId === cur && !n.deletedAt && S.cards[n.id]);
  const ids = new Set(nodes.map(n => n.id));
  const edges = [...ENGINE.model.edges.values()].filter(e => ids.has(e.from) && ids.has(e.to));
  return { nodes, edges };
}

async function renderAlt() {
  if (!altMode) return;
  const av = $('#altView');
  if (av.contains(document.activeElement) && document.activeElement.matches('textarea, input')) return; // don't disturb typing
  const { nodes, edges } = await boardModel();
  if (!altMode) return;
  const T = store.v2api.tree, keep = av.scrollTop;
  av.hidden = false; av.innerHTML = '';
  av.append(altMode === 'map' ? mapView(T, nodes, edges) : outlineView(T, nodes, edges));
  av.scrollTop = keep;
}

/* ---------- Outline ---------- */
function outlineKey(c) {
  switch (c.type) {
    case 'note': return c.title ? 'title' : 'text';
    case 'link': return c.heading ? 'heading' : 'title';
    case 'image': return c.heading ? 'heading' : 'text';
    case 'todo': case 'board': case 'frame': return 'title';
    default: return 'text';
  }
}
function outlineView(T, nodes, edges) {
  const tree = T.outlineTree(nodes, edges, sizeOnBoard), closed = outlineClosed.get(cur) || new Set(); outlineClosed.set(cur, closed);
  const wrap = h('div', { class: 'outline' },
    h('h1', { class: 'otitle' }, boardTitle(cur)),
    h('p', { class: 'omuted' }, 'Outline — the board as a list: slides and groups hold the cards inside them, and connected ideas sit under the card they come from. Type to edit · Enter adds a card · ↗ shows it on the board.'));
  const list = h('div', { class: 'olist', role: 'tree' });
  const row = (id, depth) => {
    const c = S.cards[id]; if (!c) return;
    const kids = tree.children.get(id) || [], isClosed = closed.has(id), key = outlineKey(c);
    const ph = c.type === 'link' ? (c.url || 'Link') : c.type === 'frame' ? (c.kind === 'group' ? 'Group' : 'Slide') : c.type === 'board' ? 'Untitled board' : 'Empty';
    const ta = h('textarea', { class: 'otext', rows: 1, value: c[key] || '', placeholder: ph, 'aria-label': c.type + ' text' });
    ta.addEventListener('input', () => { c[key] = ta.value; save(); });
    ta.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); outlineNewAfter(id, tree); }
      if (e.key === 'ArrowDown' && ta.selectionStart === ta.value.length) { const all = [...list.querySelectorAll('.otext')], i = all.indexOf(ta); if (all[i + 1]) { e.preventDefault(); all[i + 1].focus(); } }
      if (e.key === 'ArrowUp' && ta.selectionStart === 0) { const all = [...list.querySelectorAll('.otext')], i = all.indexOf(ta); if (i > 0) { e.preventDefault(); all[i - 1].focus(); } }
    });
    ta.addEventListener('blur', () => checkpoint());
    const r = h('div', { class: 'orow' + (c.type === 'frame' ? ' oframe' : ''), role: 'treeitem', 'aria-level': depth + 1, dataset: { id }, style: `padding-left:${depth * 22}px` },
      kids.length ? h('button', { class: 'otog', title: isClosed ? 'Show what is inside' : 'Hide what is inside', 'aria-expanded': isClosed ? 'false' : 'true', onclick: () => { isClosed ? closed.delete(id) : closed.add(id); renderAlt(); } }, isClosed ? '▸' : '▾') : h('span', { class: 'otog' }),
      h('span', { class: 'oic', 'aria-hidden': 'true' }, ICON_OF[c.type] || '•'),
      ta,
      kids.length && isClosed ? h('span', { class: 'ocount' }, String(kids.length)) : null,
      h('button', { class: 'oshow', title: 'Show it on the board', onclick: () => showOnBoard(id) }, '↗'));
    list.append(r);
    if (c.type === 'todo' && !isClosed) (c.items || []).forEach(it => list.append(h('div', { class: 'orow oitem', style: `padding-left:${(depth + 1) * 22 + 28}px` }, h('span', {}, (it.d ? '☑ ' : '☐ ') + (it.t || '')))));
    if (!isClosed) kids.forEach(k => row(k, depth + 1));
  };
  tree.roots.forEach(id => row(id, 0));
  if (!tree.roots.length) list.append(h('p', { class: 'omuted' }, 'This board is empty. Switch to Board to add cards, or press the button below.'));
  wrap.append(list, h('button', { class: 'btn', style: 'margin-top:14px', onclick: () => outlineNewAfter(null, tree) }, '＋ New card'));
  return wrap;
}
/** Enter in the Outline: a new note after this one — below it on the board, connected to the same idea. */
async function outlineNewAfter(id, tree) {
  checkpoint();
  const after = id && S.cards[id], s = after ? sizeOnBoard(id) : null;
  let x = 80, y = 80;
  if (after) { x = after.x; y = after.y + s.h + 24; }
  else { const b = contentBounds(); if (b) { x = b.x + 40; y = b.y + b.h; } }
  const c = makeCard('note', cur, { x: Math.max(0, Math.round(x)), y: Math.max(0, Math.round(y)), text: '' });
  const p = id && tree.parent.get(id);
  if (p && S.cards[p] && S.cards[p].type !== 'frame') addConn(p, c.id);
  save(); render(); document.activeElement && document.activeElement.blur && document.activeElement.blur();
  await renderAlt();
  const t = $('#altView').querySelector(`.orow[data-id="${c.id}"] .otext`); if (t) t.focus();
}
function showOnBoard(id) { setView('board').then(() => setTimeout(() => { ensureCardEl(id); goToRect(rectOf(id), 260, 1); select(id); }, 40)); }

/* ---------- Map ---------- */
function mapView(T, nodes, edges) {
  const tree = T.mapTree(nodes, edges), wrap = h('div', { class: 'mapview' });
  const bar = h('div', { class: 'mapbar' },
    h('b', {}, boardTitle(cur)), h('span', { class: 'omuted' }, ' · Map — the ideas joined by lines, laid out as a tree. Your board is not changed.'),
    h('span', { style: 'flex:1' }),
    h('div', { class: 'seg', role: 'group', 'aria-label': 'Direction' },
      ...[['right', '→ Right'], ['down', '↓ Down']].map(([d, t]) => h('button', { class: 'vbtn' + (mapDirection === d ? ' on' : ''), 'aria-pressed': mapDirection === d ? 'true' : 'false', onclick: () => { mapDirection = d; localStorage.setItem('ideaspace.mapDirection', d); renderAlt(); } }, t))),
    h('button', { class: 'btn', title: 'Move these cards on the board to this layout (you can undo it)', disabled: !tree.roots.length, onclick: () => keepMapLayout(T, tree) }, 'Keep this layout'));
  wrap.append(bar);
  if (!tree.roots.length) { wrap.append(h('div', { class: 'mapempty' }, h('h2', {}, 'No connected ideas yet'), h('p', {}, 'Join cards with lines (drag the ⊕ handle from one card to another), or press Tab on a note to add a connected idea. They appear here as a mind map.'))); return wrap; }
  const pos = T.layoutTree(tree, sizeOnBoard, { direction: mapDirection });
  let W = 0, H = 0; for (const p of pos.values()) { W = Math.max(W, p.x + p.w); H = Math.max(H, p.y + p.h); }
  const pad = 30, stage = h('div', { class: 'mapstage', style: `width:${W + pad * 2}px;height:${H + pad * 2}px` });
  const svg = sv('svg', { class: 'maplines', width: W + pad * 2, height: H + pad * 2 });
  T.walk(tree, id => {
    const p = pos.get(id);
    for (const k of tree.children.get(id) || []) {
      const q = pos.get(k), right = mapDirection === 'right';
      const a = right ? { x: p.x + p.w, y: p.y + p.h / 2 } : { x: p.x + p.w / 2, y: p.y + p.h }, b = right ? { x: q.x, y: q.y + q.h / 2 } : { x: q.x + q.w / 2, y: q.y };
      const m = right ? `C${(a.x + b.x) / 2 + pad},${a.y + pad} ${(a.x + b.x) / 2 + pad},${b.y + pad}` : `C${a.x + pad},${(a.y + b.y) / 2 + pad} ${b.x + pad},${(a.y + b.y) / 2 + pad}`;
      const k2 = Object.values(S.conns).find(e => e.from === id && e.to === k);
      svg.append(sv('path', { d: `M${a.x + pad},${a.y + pad} ${m} ${b.x + pad},${b.y + pad}`, fill: 'none', stroke: (k2 && k2.color) || LINE_COLORS[0], 'stroke-width': 2, 'stroke-linecap': 'round' }));
    }
  });
  stage.append(svg);
  T.walk(tree, id => {
    const c = S.cards[id], p = pos.get(id); if (!c) return;
    const bg = c.type === 'note' ? (NOTE_COLORS[c.color] || '#fff') : c.type === 'board' ? (c.color || '#c9a678') : '';
    stage.append(h('button', { class: 'mnode t-' + c.type, title: 'Show on the board', style: `left:${p.x + pad}px;top:${p.y + pad}px;width:${p.w}px;min-height:${Math.min(p.h, 120)}px;${bg ? 'background:' + bg : ''}`, onclick: () => showOnBoard(id) },
      h('span', { class: 'oic', 'aria-hidden': 'true' }, ICON_OF[c.type] || ''), h('span', { class: 'mtext' }, label(c))));
  });
  const view = h('div', { class: 'mapscroll' }, stage);
  requestAnimationFrame(() => { const k = Math.min(1, (view.clientWidth - 20) / (W + pad * 2)); if (k < 1) { stage.style.transform = `scale(${Math.max(0.35, k)})`; stage.style.transformOrigin = '0 0'; stage.style.marginBottom = `-${(H + pad * 2) * (1 - Math.max(0.35, k))}px`; } });
  wrap.append(view);
  return wrap;
}
function keepMapLayout(T, tree) {
  const pos = T.layoutTree(tree, sizeOnBoard, { direction: mapDirection }), ids = [...pos.keys()].filter(id => S.cards[id] && !S.cards[id].locked);
  if (!ids.length) return;
  const x0 = Math.min(...ids.map(id => S.cards[id].x)), y0 = Math.min(...ids.map(id => S.cards[id].y));
  checkpoint();
  ids.forEach(id => { const p = pos.get(id); S.cards[id].x = Math.max(0, Math.round(x0 + p.x)); S.cards[id].y = Math.max(0, Math.round(y0 + p.y)); });
  save();
  setView('board').then(() => { zoomFit(); toast(`Laid out ${plural(ids.length, 'card')} like the map`, 'Undo', () => undo()); });
}
