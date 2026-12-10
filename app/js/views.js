// Ideaspace — the view switcher (Board · Map · Outline · Slides · Page) and the Map and Outline views.
// Views never change content by themselves: they read the board's nodes from the model (js/ops engine) and lay
// them out (js/layout/tree.js). Edits made in a view (typing, a new card, "Keep this layout") change the board like
// any other edit, so they can be undone. Loaded as a classic script; the layout module comes through js/bridge.js.
let altMode = null;                       // 'map' | 'outline' | null
// Map settings are a view setting per board (this device): layout 'mind' (tree) or 'flow' (graph, loops allowed);
// direction 'right' | 'down', plus 'radial' for the mind map.
function mapPrefs(b = cur) {
  let p = {}; try { p = JSON.parse(localStorage.getItem('ideaspace.map.' + b) || '{}') || {}; } catch {}
  const legacy = localStorage.getItem('ideaspace.mapDirection') === 'down' ? 'down' : 'right';
  const layout = p.layout === 'flow' ? 'flow' : 'mind', dirs = layout === 'mind' ? ['right', 'down', 'radial'] : ['right', 'down'];
  return { layout, direction: dirs.includes(p.direction) ? p.direction : legacy };
}
function setMapPrefs(change) { const p = Object.assign(mapPrefs(), change); try { localStorage.setItem('ideaspace.map.' + cur, JSON.stringify(p)); } catch {} renderAlt(); }
const outlineClosed = new Map();          // board id -> Set of collapsed node ids (for this visit)

function currentView() { return pageMode ? 'page' : altMode || (slidesOpen ? 'slides' : 'board'); }
function markView() {
  const v = currentView();
  document.querySelectorAll('#moreMenu [data-view]').forEach(b => { const on = b.dataset.view === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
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
    h('p', { class: 'omuted' }, 'Outline — every line is a card. Slides and groups hold the cards inside them; connected ideas sit under the card they come from.'),
    h('p', { class: 'omuted okeys' }, 'Enter new card · Tab / Shift+Tab indent · start with [ ] for a to-do · #word adds a tag · ↗ shows it on the board'));
  const tagsOf = new Map(nodes.map(n => [n.id, n.tags || []]));
  const list = h('div', { class: 'olist', role: 'tree' });
  const row = (id, depth) => {
    const c = S.cards[id]; if (!c) return;
    const kids = tree.children.get(id) || [], isClosed = closed.has(id), key = outlineKey(c);
    const ph = c.type === 'todo' ? 'To-do list' : c.type === 'link' ? (c.url || 'Link') : c.type === 'frame' ? (c.kind === 'group' ? 'Group' : 'Slide') : c.type === 'board' ? 'Untitled board' : 'Empty';
    const ta = h('textarea', { class: 'otext', rows: 1, value: c[key] || '', placeholder: ph, 'aria-label': c.type + ' text' });
    ta.addEventListener('input', () => {
      const m = c.type === 'note' && /^\[( |x|X)?\]\s/.exec(ta.value);
      if (ta.dataset.converting) return;
      if (m) return outlineMakeTodo(id, ta, !!(m[1] && m[1].trim()));
      c[key] = ta.value; save();
    });
    ta.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); outlineNewAfter(id, tree); }
      if (e.key === 'Tab') { e.preventDefault(); outlineIndent(id, tree, e.shiftKey ? -1 : 1); }
      if (e.key === 'ArrowDown' && ta.selectionStart === ta.value.length) { const all = [...list.querySelectorAll('.otext')], i = all.indexOf(ta); if (all[i + 1]) { e.preventDefault(); all[i + 1].focus(); } }
      if (e.key === 'ArrowUp' && ta.selectionStart === 0) { const all = [...list.querySelectorAll('.otext')], i = all.indexOf(ta); if (i > 0) { e.preventDefault(); all[i - 1].focus(); } }
    });
    ta.addEventListener('blur', () => checkpoint());
    const r = h('div', { class: 'orow' + (c.type === 'frame' ? ' oframe' : ''), role: 'treeitem', 'aria-level': depth + 1, dataset: { id }, style: `padding-left:${depth * 22}px` },
      kids.length ? h('button', { class: 'otog', title: isClosed ? 'Show what is inside' : 'Hide what is inside', 'aria-expanded': isClosed ? 'false' : 'true', onclick: () => { isClosed ? closed.delete(id) : closed.add(id); renderAlt(); } }, isClosed ? '▸' : '▾') : h('span', { class: 'otog' }),
      h('span', { class: 'oic', 'aria-hidden': 'true' }, ICON_OF[c.type] || '•'),
      ta,
      ...(tagsOf.get(id) || []).slice(0, 6).map(t => h('span', { class: 'otag' }, '#' + t)),
      kids.length && isClosed ? h('span', { class: 'ocount' }, String(kids.length)) : null,
      h('button', { class: 'oshow', title: 'Show it on the board', onclick: () => showOnBoard(id) }, '↗'));
    list.append(r);
    if (c.type === 'todo' && !isClosed) (c.items || []).forEach(it => {
      const box = h('input', { type: 'checkbox', checked: !!it.d, 'aria-label': 'Done', onchange: () => { checkpoint(); it.d = box.checked; save(); render(); } });
      const t = h('input', { class: 'oitext', value: it.t || '', 'aria-label': 'To-do item', placeholder: 'To-do' });
      t.addEventListener('input', () => { it.t = t.value; save(); });
      t.addEventListener('blur', () => checkpoint());
      t.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); checkpoint(); const n = { id: uid(), t: '', d: false }; c.items.splice(c.items.indexOf(it) + 1, 0, n); save(); render(); t.blur(); renderAlt().then(() => { const f = $('#altView').querySelector(`.oitem[data-item="${n.id}"] .oitext`); f && f.focus(); }); } });
      list.append(h('div', { class: 'orow oitem' + (it.d ? ' done' : ''), dataset: { item: it.id }, style: `padding-left:${(depth + 1) * 22 + 28}px` }, box, t));
    });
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
/** "[ ] " at the start of a note in the Outline: the note becomes a to-do card with that line as its first item. */
async function outlineMakeTodo(id, ta, done) {
  const c = S.cards[id]; if (!c || c.type !== 'note') return;
  ta.dataset.converting = '1'; // keep the focus here while it saves, so nothing typed meanwhile is lost
  checkpoint();
  const rest = () => ta.value.replace(/^\[( |x|X)?\]\s/, '');
  const item = { id: uid(), t: rest(), d: done };
  c.type = 'todo'; c.title = c.title || ''; c.items = [item]; delete c.text; delete c.sub;
  save(); render(); saveNow(); await saveChain;
  item.t = rest(); save();
  let typed = ''; const hold = e => { if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { typed += e.key; e.preventDefault(); } };
  document.addEventListener('keydown', hold, true); // keys typed while the row is redrawn go into the new to-do
  ta.blur();
  try { await renderAlt(); } finally { document.removeEventListener('keydown', hold, true); }
  if (typed) { item.t += typed; save(); }
  const f = $('#altView').querySelector(`.oitem[data-item="${item.id}"] .oitext`); if (f) { f.value = item.t; f.focus(); f.setSelectionRange(f.value.length, f.value.length); }
}
/** Tab / Shift+Tab in the Outline: nest a card under the card above it, or lift it one level — by changing lines. */
async function outlineIndent(id, tree, dir) {
  const c = S.cards[id]; if (!c || c.type === 'frame') return;
  const parent = tree.parent.get(id), sibs = parent ? tree.children.get(parent) || [] : tree.roots;
  const lineFrom = (a, b) => Object.values(S.conns).find(k => k.from === a && k.to === b);
  checkpoint();
  if (dir > 0) {
    const prev = sibs[sibs.indexOf(id) - 1];
    if (!prev || !S.cards[prev] || S.cards[prev].type === 'frame') return toast('Tab nests a card under the card just above it.');
    const old = parent && S.cards[parent] && S.cards[parent].type !== 'frame' && lineFrom(parent, id);
    if (old) delete S.conns[old.id];
    addConn(prev, id);
  } else {
    if (!parent || !S.cards[parent]) return;
    if (S.cards[parent].type === 'frame') return toast('To take a card out of a slide or group, move it on the board.');
    const old = lineFrom(parent, id); if (old) delete S.conns[old.id];
    const gp = tree.parent.get(parent);
    if (gp && S.cards[gp] && S.cards[gp].type !== 'frame') addConn(gp, id);
  }
  save(); render(); document.activeElement && document.activeElement.blur && document.activeElement.blur();
  await renderAlt();
  const t = $('#altView').querySelector(`.orow[data-id="${id}"] .otext`); if (t) t.focus();
}
function showOnBoard(id) { setView('board').then(() => setTimeout(() => { ensureCardEl(id); goToRect(rectOf(id), 260, 1); select(id); }, 40)); }

/* ---------- Map ---------- */
/** Positions and lines for the Map, from the current layout settings. */
function mapLayout(T, nodes, edges) {
  const { layout, direction } = mapPrefs();
  if (layout === 'flow') {
    const { pos, back } = T.flowLayout(nodes, edges, sizeOnBoard, { direction });
    const lines = edges.filter(e => pos.has(e.from) && pos.has(e.to) && e.from !== e.to).map(e => ({ from: e.from, to: e.to, id: e.id, back: back.has(e.id) }));
    return { pos, lines, layout, direction, arrows: true };
  }
  const tree = T.mapTree(nodes, edges), lines = [];
  T.walk(tree, id => { for (const k of tree.children.get(id) || []) { const e = edges.find(x => x.from === id && x.to === k); lines.push({ from: id, to: k, id: e && e.id }); } });
  const pos = direction === 'radial' ? T.radialLayout(tree, sizeOnBoard) : T.layoutTree(tree, sizeOnBoard, { direction });
  return { pos, lines, layout, direction, arrows: false };
}
function mapView(T, nodes, edges) {
  const L = mapLayout(T, nodes, edges), wrap = h('div', { class: 'mapview' });
  const segBtn = (on, text, title, fn) => h('button', { class: 'vbtn' + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false', title, onclick: fn }, text);
  const dirs = L.layout === 'mind' ? [['right', '→ Right'], ['down', '↓ Down'], ['radial', '◎ Radial']] : [['right', '→ Right'], ['down', '↓ Down']];
  const bar = h('div', { class: 'mapbar' },
    h('b', {}, boardTitle(cur)), h('span', { class: 'omuted' }, L.layout === 'flow' ? ' · Flow — every line, loops included. Your board is not changed.' : ' · Mind map — each idea under the one it comes from. Your board is not changed.'),
    h('span', { style: 'flex:1' }),
    h('div', { class: 'seg', role: 'group', 'aria-label': 'Map layout' },
      segBtn(L.layout === 'mind', 'Mind map', 'A tree: each idea under the first line that leads to it', () => setMapPrefs({ layout: 'mind' })),
      segBtn(L.layout === 'flow', 'Flow', 'A graph: every line, in the direction it points (loops allowed)', () => setMapPrefs({ layout: 'flow', direction: L.direction === 'radial' ? 'right' : L.direction }))),
    h('div', { class: 'seg', role: 'group', 'aria-label': 'Direction' }, ...dirs.map(([d, t]) => segBtn(L.direction === d, t, '', () => setMapPrefs({ direction: d })))),
    h('button', { class: 'btn', title: 'Move these cards on the board to this layout (you can undo it)', disabled: !L.pos.size, onclick: () => keepMapLayout(L) }, 'Keep this layout'));
  wrap.append(bar);
  if (!L.pos.size) { wrap.append(h('div', { class: 'mapempty' }, h('h2', {}, 'No connected ideas yet'), h('p', {}, 'Join cards with lines (drag the ⊕ handle from one card to another), or press Tab on a note to add a connected idea. They appear here as a mind map or a flow.'))); return wrap; }
  let W = 0, H = 0; for (const p of L.pos.values()) { W = Math.max(W, p.x + p.w); H = Math.max(H, p.y + p.h); }
  if (L.lines.some(l => l.back)) { if (L.direction === 'down') W += 140; else H += 140; } // room for lines that loop back
  const pad = 40, stage = h('div', { class: 'mapstage', style: `width:${W + pad * 2}px;height:${H + pad * 2}px` });
  const svg = sv('svg', { class: 'maplines', width: W + pad * 2, height: H + pad * 2 });
  if (L.arrows) { const defs = sv('defs'), mk = sv('marker', { id: 'mapArrow', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }); mk.append(sv('path', { d: 'M0,0 L10,5 L0,10 z', class: 'maparrowhead' })); defs.append(mk); svg.append(defs); }
  for (const ln of L.lines) {
    const p = L.pos.get(ln.from), q = L.pos.get(ln.to); if (!p || !q) continue;
    let d;
    if (L.direction === 'radial') d = `M${p.x + p.w / 2 + pad},${p.y + p.h / 2 + pad} L${q.x + q.w / 2 + pad},${q.y + q.h / 2 + pad}`;
    else if (ln.back) { // a loop: go round the outside
      const right = L.direction === 'right', a = right ? { x: p.x + p.w / 2, y: p.y + p.h } : { x: p.x + p.w, y: p.y + p.h / 2 }, b = right ? { x: q.x + q.w / 2, y: q.y + q.h } : { x: q.x + q.w, y: q.y + q.h / 2 };
      const off = 60 + Math.abs(right ? a.x - b.x : a.y - b.y) * 0.15;
      d = right ? `M${a.x + pad},${a.y + pad} C${a.x + pad},${Math.max(a.y, b.y) + off + pad} ${b.x + pad},${Math.max(a.y, b.y) + off + pad} ${b.x + pad},${b.y + pad}` : `M${a.x + pad},${a.y + pad} C${Math.max(a.x, b.x) + off + pad},${a.y + pad} ${Math.max(a.x, b.x) + off + pad},${b.y + pad} ${b.x + pad},${b.y + pad}`;
    } else {
      const right = L.direction === 'right';
      const a = right ? { x: p.x + p.w, y: p.y + p.h / 2 } : { x: p.x + p.w / 2, y: p.y + p.h }, b = right ? { x: q.x, y: q.y + q.h / 2 } : { x: q.x + q.w / 2, y: q.y };
      d = right ? `M${a.x + pad},${a.y + pad} C${(a.x + b.x) / 2 + pad},${a.y + pad} ${(a.x + b.x) / 2 + pad},${b.y + pad} ${b.x + pad},${b.y + pad}` : `M${a.x + pad},${a.y + pad} C${a.x + pad},${(a.y + b.y) / 2 + pad} ${b.x + pad},${(a.y + b.y) / 2 + pad} ${b.x + pad},${b.y + pad}`;
    }
    const k = ln.id && S.conns[ln.id], attrs = { d, class: 'mapline' + (ln.back ? ' back' : ''), fill: 'none', 'stroke-linecap': 'round' };
    if (k && k.color && k.color !== LINE_COLORS[0]) attrs.style = `stroke:${k.color}`;
    if (L.arrows) attrs['marker-end'] = 'url(#mapArrow)';
    svg.append(sv('path', attrs));
  }
  stage.append(svg);
  for (const [id, p] of L.pos) {
    const c = S.cards[id]; if (!c) continue;
    const bg = c.type === 'note' ? (NOTE_COLORS[c.color] || '') : c.type === 'board' ? (c.color || '') : '';
    stage.append(h('button', { class: 'mnode t-' + c.type, dataset: { id }, title: 'Show on the board', style: `left:${p.x + pad}px;top:${p.y + pad}px;width:${p.w}px;min-height:${Math.min(p.h, 120)}px;${bg ? 'background:' + bg : ''}`, onclick: () => showOnBoard(id) },
      h('span', { class: 'oic', 'aria-hidden': 'true' }, ICON_OF[c.type] || ''), h('span', { class: 'mtext' }, label(c))));
  }
  const view = h('div', { class: 'mapscroll' }, stage);
  requestAnimationFrame(() => { const k = Math.min(1, (view.clientWidth - 20) / (W + pad * 2)); if (k < 1) { const z = Math.max(0.35, k); stage.style.transform = `scale(${z})`; stage.style.transformOrigin = '0 0'; stage.style.marginBottom = `-${(H + pad * 2) * (1 - z)}px`; } });
  wrap.append(view);
  return wrap;
}
function keepMapLayout(L) {
  const ids = [...L.pos.keys()].filter(id => S.cards[id] && !S.cards[id].locked);
  if (!ids.length) return;
  const x0 = Math.min(...ids.map(id => S.cards[id].x)), y0 = Math.min(...ids.map(id => S.cards[id].y));
  checkpoint();
  ids.forEach(id => { const p = L.pos.get(id); S.cards[id].x = Math.max(0, Math.round(x0 + p.x)); S.cards[id].y = Math.max(0, Math.round(y0 + p.y)); });
  save();
  setView('board').then(() => { zoomFit(); toast(`Laid out ${plural(ids.length, 'card')} like the map`, 'Undo', () => undo()); });
}
