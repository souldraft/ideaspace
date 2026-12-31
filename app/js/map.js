// Ideaspace — the Map tool (step 2.7): mind maps and flows as their own documents (store `maps`).
// Layouts come from the parked board views (js/layout/tree.js through bridge.js): a tidy tree (→ right, ↓ down),
// a radial mind map, or a flow (every line in its direction, loops allowed). A dragged idea keeps its own x/y until
// "Tidy". Keys: Tab child · Enter sibling · F2 / typing edits · Delete · arrows move · Space folds · Alt+↑↓ order ·
// Alt+Shift+L link (to a card or a web address, #29; the code is in maprail.js) · Alt+Shift+O open it.
// A branch can be sent to Slides (a slide item that refers to it, with a stored copy).
// Loaded as a classic script after outline.js. Text only ever goes into textContent / values / SVG text nodes.
const MP = { doc: null, undo: [], redo: [], saveT: 0, root: null, sel: null, editing: null, k: 1, fitted: false, typingT: 0, L: null };
const MP_COLORS = [['', 'Plain'], ['#FDE68A', 'Yellow'], ['#BBF7D0', 'Green'], ['#BFDBFE', 'Blue'], ['#FBCFE8', 'Pink'], ['#FED7AA', 'Orange'], ['#E9D5FF', 'Purple']];
const MP_PAD = 40, MP_CH = 7.4;

/** Lines of text an idea shows, and its box (an estimate, the same on every screen and in slide copies). */
/** Width of a character at 14 px (an estimate that errs wide, so text is never cut): wide letters, capitals, narrow ones. */
const mpCw = ch => /[MW@%mw]/.test(ch) ? 14.4 : /[A-HK-Z0-9#&]/.test(ch) ? 10.9 : /[ilj.,'|!:;\s()\[\]I]/.test(ch) ? 5.4 : /[ftr]/.test(ch) ? 6.4 : ch > '\u2E7F' ? 15 : 8.9; // measured on the app's font, rounded up
function mpBox(n, root) {
  const t = String((n && n.text) || '').trim() || (root ? 'Central idea' : 'New idea'), raw = t.split('\n').slice(0, 8);
  const k = root ? 1.05 : 1, maxW = root ? 320 : 260, padX = 30 + (root ? 4 : 0); // the centre idea is bold with a thicker border
  const wOf = s => [...s].reduce((a, ch) => a + mpCw(ch) * k, 0);
  const w = Math.ceil(Math.min(maxW, Math.max(90, Math.max(...raw.map(wOf)) + padX)) - 1e-6), room = w - padX;
  const lines = [];
  for (const l of raw) { // wrap by width, at a space when there is one
    if (!l) { lines.push(''); continue; }
    let cur = '';
    for (const ch of l) { if (wOf(cur + ch) > room && cur) { const sp = cur.lastIndexOf(' '); if (sp > 0 && ch !== ' ') { lines.push(cur.slice(0, sp)); cur = cur.slice(sp + 1) + ch; } else { lines.push(cur); cur = ch === ' ' ? '' : ch; } } else cur += ch; }
    lines.push(cur);
  }
  const maxL = root ? 9 : 7, shown = lines.slice(0, maxL); if (lines.length > maxL) shown[maxL - 1] = shown[maxL - 1].slice(0, -1) + '…';
  const hh = 20 * shown.length + 22 + (root ? 2 : 0), sh = n && n.shape;
  if (sh === 'diamond') return { w: Math.round(w * 1.45), h: Math.round(hh * 1.7), lines: shown };
  if (sh === 'circle') { const d = Math.round(Math.max(w * 1.08, hh * 1.5)); return { w: d, h: d, lines: shown }; }
  return { w, h: hh, lines: shown };
}
/** A free label's box (an estimate; map coordinates). */
function mpLabelBox(l) { const s = l.size || 18, rows = String(l.text || ' ').split('\n').slice(0, 20); return { w: Math.max(40, Math.min(640, Math.max(...rows.map(r => r.length)) * s * 0.56 + 16)), h: rows.length * s * 1.3 + 10 }; }
/** Each idea under the first line that leads to it (no loops); roots first by rootId, then in the order made. */
function mpTree(doc) {
  const parent = new Map(), children = new Map(), nodes = doc.nodes;
  const loops = (c, p) => { let x = p, g = 0; while (x && g++ < 10000) { if (x === c) return true; x = parent.get(x); } return false; };
  for (const e of doc.edges) {
    if (!nodes[e.from] || !nodes[e.to] || e.from === e.to || parent.has(e.to) || e.to === doc.rootId || loops(e.to, e.from)) continue;
    parent.set(e.to, e.from); if (!children.has(e.from)) children.set(e.from, []); children.get(e.from).push(e.to);
  }
  const roots = Object.keys(nodes).filter(id => !parent.has(id));
  if (doc.rootId && nodes[doc.rootId]) roots.sort((a, b) => (b === doc.rootId) - (a === doc.rootId));
  return { roots, children, parent };
}
/** The idea and everything that comes from it: the branch in a mind map, everything reachable in a flow. */
function mpBranch(doc, id) {
  const out = new Set([id]), list = [id];
  if (doc.kind === 'flow') { for (let i = 0; i < list.length; i++) for (const e of doc.edges) if (e.from === list[i] && doc.nodes[e.to] && !out.has(e.to)) { out.add(e.to); list.push(e.to); } }
  else { const t = mpTree(doc); for (let i = 0; i < list.length; i++) for (const k of t.children.get(list[i]) || []) if (!out.has(k)) { out.add(k); list.push(k); } }
  return out;
}
/** Positions (layout px, offset so everything starts at 0,0) and the lines to draw. */
function mpLayout(doc, { manual = true } = {}) {
  const T = store.v2api.tree, size = id => mpBox(doc.nodes[id], id === doc.rootId), dir = doc.direction || 'right';
  let pos = new Map(), lines = [], hidden = new Set();
  const ids = Object.keys(doc.nodes);
  if (doc.kind === 'flow') {
    const d2 = dir === 'down' ? 'down' : 'right', arr = ids.map((id, i) => ({ id, x: 0, y: i * 40 }));
    const r = T.flowLayout(arr, doc.edges, size, { direction: d2 }); pos = r.pos;
    lines = doc.edges.filter(e => doc.nodes[e.from] && doc.nodes[e.to] && e.from !== e.to).map(e => ({ id: e.id, from: e.from, to: e.to, back: r.back.has(e.id), label: e.label, style: e.style, arrow: true }));
    // ideas with no lines yet sit in a row after the flow
    let W = 0, H = 0; for (const p of pos.values()) { W = Math.max(W, p.x + p.w); H = Math.max(H, p.y + p.h); }
    let c = 0; for (const id of ids) if (!pos.has(id)) { const s = size(id); pos.set(id, d2 === 'right' ? { x: c, y: H ? H + 60 : 0, w: s.w, h: s.h } : { x: W ? W + 60 : 0, y: c, w: s.w, h: s.h }); c += (d2 === 'right' ? s.w : s.h) + 28; }
  } else {
    const tree = mpTree(doc), vis = { roots: tree.roots, children: new Map() };
    const hide = id => { for (const k of tree.children.get(id) || []) { hidden.add(k); hide(k); } };
    T.walk(tree, id => { if (hidden.has(id)) return; if (doc.nodes[id].collapsed) hide(id); else vis.children.set(id, tree.children.get(id) || []); });
    pos = dir === 'radial' ? T.radialLayout(vis, size) : T.layoutTree(vis, size, { direction: dir });
    const inTree = new Set();
    for (const [p, ks] of vis.children) for (const k of ks) { const e = doc.edges.find(x => x.from === p && x.to === k); if (e) inTree.add(e.id); lines.push({ id: e && e.id, from: p, to: k, label: e && e.label, style: e && e.style }); }
    for (const e of doc.edges) if (!inTree.has(e.id) && pos.has(e.from) && pos.has(e.to) && e.from !== e.to) lines.push({ id: e.id, from: e.from, to: e.to, label: e.label, style: e.style, cross: true });
  }
  if (manual) for (const [id, p] of pos) { const n = doc.nodes[id]; if (Number.isFinite(n.x) && Number.isFinite(n.y)) { p.x = n.x; p.y = n.y; } }
  let x0 = Infinity, y0 = Infinity, W = 0, H = 0;
  const extra = [...(doc.labels || []).map(l => ({ x: l.x, y: l.y, ...mpLabelBox(l) })), ...(doc.ink || []).map(k => ({ x: k.x, y: k.y, w: k.w, h: k.h }))];
  for (const p of [...pos.values(), ...extra]) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); }
  if (!pos.size && !extra.length) x0 = y0 = 0;
  for (const p of pos.values()) { p.x -= x0; p.y -= y0; W = Math.max(W, p.x + p.w); H = Math.max(H, p.y + p.h); }
  for (const p of extra) { W = Math.max(W, p.x - x0 + p.w); H = Math.max(H, p.y - y0 + p.h); }
  if (lines.some(l => l.back)) { if (dir === 'down') W += 140; else H += 140; } // room for lines that loop back
  return { pos, lines, hidden, W, H, x0, y0, dir: doc.kind === 'flow' && dir === 'radial' ? 'right' : dir };
}
/** SVG path for a line between two boxes (pad already added by the caller). */
/** Where the line from the middle of box p towards the middle of box q leaves p. */
function mpEdgePt(p, q) {
  const cx = p.x + p.w / 2, cy = p.y + p.h / 2, dx = q.x + q.w / 2 - cx, dy = q.y + q.h / 2 - cy;
  if (!dx && !dy) return { x: cx, y: cy };
  const t = Math.min(dx ? Math.abs(p.w / 2 / dx) : Infinity, dy ? Math.abs(p.h / 2 / dy) : Infinity);
  return { x: cx + dx * t, y: cy + dy * t };
}
function mpPath(p, q, dir, { back = false, straight = false, curve = 'curved' } = {}) {
  if (dir === 'radial' || straight || curve === 'straight') { const a = mpEdgePt(p, q), b = mpEdgePt(q, p); return `M${a.x},${a.y} L${b.x},${b.y}`; }
  const right = dir !== 'down';
  if (back) {
    const a = right ? { x: p.x + p.w / 2, y: p.y + p.h } : { x: p.x + p.w, y: p.y + p.h / 2 }, b = right ? { x: q.x + q.w / 2, y: q.y + q.h } : { x: q.x + q.w, y: q.y + q.h / 2 };
    const off = 60 + Math.abs(right ? a.x - b.x : a.y - b.y) * 0.15, m = right ? Math.max(a.y, b.y) + off : Math.max(a.x, b.x) + off;
    return right ? `M${a.x},${a.y} C${a.x},${m} ${b.x},${m} ${b.x},${b.y}` : `M${a.x},${a.y} C${m},${a.y} ${m},${b.y} ${b.x},${b.y}`;
  }
  // leave from the side facing the other idea (so hand-moved ideas still join neatly)
  if (right) { const fwd = q.x >= p.x + p.w / 2, a = { x: fwd ? p.x + p.w : p.x, y: p.y + p.h / 2 }, b = { x: fwd ? q.x : q.x + q.w, y: q.y + q.h / 2 }, mx = (a.x + b.x) / 2;
    return curve === 'elbow' ? `M${a.x},${a.y} H${mx} V${b.y} H${b.x}` : `M${a.x},${a.y} C${mx},${a.y} ${mx},${b.y} ${b.x},${b.y}`; }
  const fwd = q.y >= p.y + p.h / 2, a = { x: p.x + p.w / 2, y: fwd ? p.y + p.h : p.y }, b = { x: q.x + q.w / 2, y: fwd ? q.y : q.y + q.h }, my = (a.y + b.y) / 2;
  return curve === 'elbow' ? `M${a.x},${a.y} V${my} H${b.x} V${b.y}` : `M${a.x},${a.y} C${a.x},${my} ${b.x},${my} ${b.x},${b.y}`;
}
const mpLabelAt = (p, q) => ({ x: (p.x + p.w / 2 + q.x + q.w / 2) / 2, y: (p.y + p.h / 2 + q.y + q.h / 2) / 2 });
/** The lines layer (shared by the editor and slide copies). boxes: id -> {x,y,w,h} with pad added. */
function mpLinesSvg(lines, boxes, dir, W, H, markerId, { hit = false, picked = null } = {}) {
  const svg = sv('svg', { class: 'mplines', width: W, height: H, viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
  const defs = sv('defs'), mk = sv('marker', { id: markerId, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' });
  mk.append(sv('path', { d: 'M0,0 L10,5 L0,10 z', class: 'mparrow' })); defs.append(mk); svg.append(defs);
  for (const ln of lines) {
    const p = boxes.get(ln.from), q = boxes.get(ln.to); if (!p || !q) continue;
    const st = ln.style || {}, a = { d: mpPath(p, q, dir, { back: ln.back, straight: ln.cross, curve: st.curve }), class: 'mpline' + (ln.back ? ' back' : '') + (ln.cross ? ' cross' : '') + (picked && ln.id === picked ? ' picked' : ''), fill: 'none', 'stroke-linecap': 'round' };
    const css = []; if (st.color) css.push(`stroke:${st.color}`); if (st.width) css.push(`stroke-width:${st.width}`); if (st.dash || ln.cross) css.push('stroke-dasharray:6 6'); if (css.length) a.style = css.join(';');
    if (ln.arrow) a['marker-end'] = `url(#${markerId})`;
    svg.append(sv('path', a));
    if (hit && ln.id) svg.append(sv('path', { d: a.d, class: 'mphit', 'data-edge': ln.id, fill: 'none' }));
    if (ln.label) { const m = mpLabelAt(p, q), t = sv('text', { x: m.x, y: m.y - 6, class: 'mplabel', 'text-anchor': 'middle' }); t.textContent = ln.label; svg.append(t); }
  }
  return svg;
}

/* ---------------- the editor ---------------- */
async function renderMapDoc(wrap, d) {
  if (!MP.doc || MP.doc.id !== d.id) { MP.undo = []; MP.redo = []; MP.k = 1; MP.fitted = false; if (!MP.sel || !d.nodes[MP.sel]) MP.sel = null; }
  MP.doc = structuredClone(d); MP.root = wrap; MP.editing = null; MP.pick = null; MP.tool = 'select';
  wrap.classList.add('mpwrap');
  if (!wrap.mpKeys) { wrap.mpKeys = true; wrap.addEventListener('keydown', e => mpRailKey(e)); }
  if (SLIDES_TOOL) await refreshBacklinks();
  if (!Object.keys(MP.doc.nodes).length) { // a new map starts with its central idea
    const id = uid(); MP.doc.nodes[id] = { text: MP.doc.title || '' }; MP.doc.rootId = id; MP.sel = id; drawMap(); mpQueue(); return mpEdit(id, { select: true });
  }
  if (!MP.sel) MP.sel = MP.doc.rootId && MP.doc.nodes[MP.doc.rootId] ? MP.doc.rootId : Object.keys(MP.doc.nodes)[0];
  drawMap();
  mpFocus(MP.sel);
}
/* #74: where each idea is on screen now (its place plus any glide still running), to glide from on the next draw */
function mpSeenBoxes(wrap, doc) {
  if (MP.seenDoc !== doc) return null;
  const out = new Map(), els = wrap.querySelectorAll('.mpstage > .mpnode'); if (!els.length || els.length > 60) return null;
  els.forEach(el => { const t = getComputedStyle(el).transform, m = t && t !== 'none' ? new DOMMatrixReadOnly(t) : null;
    out.set(el.dataset.id, { x: parseFloat(el.style.left) + (m ? m.e : 0), y: parseFloat(el.style.top) + (m ? m.f : 0), w: parseFloat(el.style.width), h: parseFloat(el.style.height) }); });
  return out;
}
/* #74: after a redraw, ideas glide from where they were to their new places (flip, --dur-4, --ease-in-out); a new
   idea grows out of its parent (from the parent's centre, scale .6, fading in). The lines follow: while the glide
   runs they are drawn again each frame from where the ideas are. Only up to 60 ideas; reduced motion: no glide. */
function mpGlide(stage, boxes, prev, parentOf, redrawLines) {
  if (!prev || boxes.size > 60 || typeof motionOK !== 'function' || !motionOK()) return;
  const D = dur(4), ease = getComputedStyle(document.documentElement).getPropertyValue('--ease-in-out').trim() || 'ease-in-out';
  const els = new Map([...stage.querySelectorAll(':scope > .mpnode')].map(el => [el.dataset.id, el])), moving = []; let any = false; // the stage is not on the page yet: keep the animations as they are made
  for (const [id, b] of boxes) {
    const el = els.get(id); if (!el) continue; const o = prev.get(id);
    if (o) { const dx = o.x - b.x, dy = o.y - b.y; if (Math.abs(dx) < .5 && Math.abs(dy) < .5) continue;
      moving.push(el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: D, easing: ease })); any = true; continue; }
    const pid = parentOf(id), pb = pid && (prev.get(pid) || boxes.get(pid));
    if (!pb) { el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: D, easing: ease }); continue; }
    moving.push(el.animate([{ transform: `translate(${pb.x + pb.w / 2 - (b.x + b.w / 2)}px, ${pb.y + pb.h / 2 - (b.y + b.h / 2)}px) scale(.6)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: D, easing: ease })); any = true;
  }
  if (!any) return;
  const t0 = performance.now();
  const tick = () => { // the lines follow until the ideas have stopped (not a fixed time: a busy machine may start the glide late)
    if (!stage.isConnected) return;
    const done = moving.every(a => a.playState === 'finished' || a.playState === 'idle') || performance.now() - t0 > D * 4, at = new Map();
    for (const [id, b] of boxes) { const el = els.get(id); let dx = 0, dy = 0;
      if (el && !done) { const t = getComputedStyle(el).transform; if (t && t !== 'none') { const m = new DOMMatrixReadOnly(t); dx = m.e; dy = m.f; } }
      at.set(id, { x: b.x + dx, y: b.y + dy, w: b.w, h: b.h }); }
    redrawLines(done ? boxes : at);
    if (!done) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
function drawMap() {
  const wrap = MP.root, doc = MP.doc; if (!wrap || !doc) return;
  const sc = wrap.querySelector('.mpscroll'), keep = sc ? [sc.scrollLeft, sc.scrollTop] : null;
  const seen = mpSeenBoxes(wrap, doc); MP.seenDoc = doc;
  wrap.innerHTML = '';
  const L = MP.L = mpLayout(doc), n = Object.keys(doc.nodes).length, manual = Object.values(doc.nodes).some(x => Number.isFinite(x.x));
  const title = h('input', { class: 'tvdoctitle mpdoctitle', value: doc.title || '', placeholder: 'Untitled map', maxLength: 200, 'aria-label': 'Map title' });
  title.addEventListener('focus', () => mpPush()); title.addEventListener('input', () => { doc.title = title.value; mpQueue(); });
  title.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); mpFocus(MP.sel); } });
  const seg = (on, text, t, fn) => h('button', { class: 'vbtn' + (on ? ' on' : ''), type: 'button', 'aria-pressed': String(on), title: t, onclick: fn }, text);
  const dirs = doc.kind === 'flow' ? [['right', 'Right', 'arrowR'], ['down', 'Down', 'arrowD']] : [['right', 'Right', 'arrowR'], ['down', 'Down', 'arrowD'], ['radial', 'Radial', 'radial']];   // #101
  const bar = h('div', { class: 'mpbar' },
    h('span', { class: 'mpkind' }, doc.kind === 'flow' ? 'Flow' : 'Mind map'),
    h('div', { class: 'seg', role: 'group', 'aria-label': 'Direction' }, ...dirs.map(([d2, t, ic]) => seg(L.dir === d2, il(ic, t), d2 === 'radial' ? 'Radial: the ideas around the centre idea' : '', () => mpChange(() => { doc.direction = d2; for (const x of Object.values(doc.nodes)) { delete x.x; delete x.y; } })))), // choosing a layout arranges every idea in it (Undo brings back where they were)
    h('span', { style: 'flex:1' }),
    h('div', { class: 'seg', role: 'group', 'aria-label': 'Zoom' },
      h('button', { class: 'vbtn', type: 'button', 'aria-label': 'Zoom out', onclick: () => mpZoom(MP.k / 1.2) }, '−'),
      h('button', { class: 'vbtn mpk', type: 'button', title: 'Fit the map', onclick: () => mpZoom(0) }, Math.round(MP.k * 100) + '%'),
      h('button', { class: 'vbtn', type: 'button', 'aria-label': 'Zoom in', onclick: () => mpZoom(MP.k * 1.2) }, '+')));
  wrap.append(h('button', { class: 'tvback', type: 'button', onpointerdown: e => e.preventDefault() /* keep the idea being typed from redrawing the map under the click */, onclick: () => mpLeave() }, ...il('arrowL', 'All maps')), title,
    h('p', { class: 'tvblurb mpkeys' }, `${plural(n, 'idea')} · Tab adds an idea` /* #116: one next-step hint; every key is on the ? sheet */), bar, mpRail());
  const W = L.W + MP_PAD * 2, H = L.H + MP_PAD * 2, boxes = new Map();
  for (const [id, p] of L.pos) boxes.set(id, { x: p.x + MP_PAD, y: p.y + MP_PAD, w: p.w, h: p.h });
  const stage = h('div', { class: 'mpstage tool-' + (MP.tool || 'select'), style: `width:${W}px;height:${H}px` });
  const at = (x, y) => ({ x: x - L.x0 + MP_PAD, y: y - L.y0 + MP_PAD });
  for (const g of doc.groups || []) { const el = mpGroupEl(g, boxes); if (el) stage.append(el); }
  const lineOpts = { hit: true, picked: MP.pick && MP.pick.t === 'edge' ? MP.pick.id : null };
  stage.append(mpLinesSvg(L.lines, boxes, L.dir, W, H, 'mpArrow', lineOpts));
  for (const k of doc.ink || []) stage.append(mpInkEl(k, at(k.x, k.y)));
  const tree = doc.kind === 'flow' ? null : mpTree(doc), tabId = MP.sel && boxes.has(MP.sel) ? MP.sel : boxes.keys().next().value;
  for (const [id, b] of boxes) {
    const node = doc.nodes[id], box = mpBox(node, id === doc.rootId), kids = tree ? (tree.children.get(id) || []).length : 0;
    const el = h('div', { class: 'mpnode sh-' + (node.shape || 'rounded') + (id === MP.sel && !MP.pick ? ' sel' : '') + (id === doc.rootId ? ' root' : '') + (node.text ? '' : ' empty'), role: 'treeitem', tabindex: id === tabId ? '0' : '-1', 'data-id': id,
      'aria-selected': String(id === MP.sel), 'aria-label': (node.text || 'New idea') + (node.collapsed ? `, folded, ${plural(mpBranch(doc, id).size - 1, 'idea')} inside` : '') + (node.link ? mpLinkSaid(node) : ''),
      style: `left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px;${node.color ? 'background:' + node.color : ''}` });
    if (node.shape === 'diamond') el.append(mpDiamond(node.color));
    el.append(h('span', { class: 'mptext' }, box.lines.join('\n')));
    if (node.note) el.append(h('span', { class: 'mpnote', title: 'Has a note', 'aria-hidden': 'true' }, '✎'));
    if (kids && node.collapsed) el.append(h('button', { class: 'mpfold', type: 'button', tabindex: '-1', title: 'Show the ideas inside', onclick: e => { e.stopPropagation(); mpFold(id); } }, '+' + (mpBranch(doc, id).size - 1)));
    const uses = SLIDES_TOOL ? backlinkChip(id) : null; if (uses) { uses.classList.add('mpbl'); el.append(uses); }
    const lk = node.link ? mpLinkIcon(id) : null; if (lk) el.append(lk); // #29
    el.addEventListener('keydown', e => mpKey(e, id));
    el.addEventListener('pointerdown', e => mpPointer(e, id, el));
    el.addEventListener('dblclick', () => mpEdit(id));
    el.addEventListener('focus', () => { if (MP.sel !== id) mpSelect(id, false); });
    stage.append(el);
  }
  for (const l of doc.labels || []) stage.append(mpLabelEl(l, at(l.x, l.y)));
  stage.addEventListener('pointerdown', e => mpStageDown(e, stage));
  mpGlide(stage, boxes, seen, id => tree ? tree.parent.get(id) : (doc.edges.find(e => e.to === id) || {}).from,
    bx => { const old = stage.querySelector(':scope > svg.mplines'); if (old) old.replaceWith(mpLinesSvg(L.lines, bx, L.dir, W, H, 'mpArrow', lineOpts)); });
  const scroll = h('div', { class: 'mpscroll' + (doc.background && mpDarkBg(doc.background) ? ' darkbg' : ''), role: 'tree', 'aria-label': doc.title || 'Map', style: doc.background ? `background-color:${doc.background}` : null }, stage);
  paintToolBg(scroll, doc); // #122: texture and ink
  const body = h('div', { class: 'mpbody' }, scroll, mpSide());
  if (MP.sel && doc.nodes[MP.sel] && !MP.pick && !MP.editing && (MP.tool || 'select') === 'select') scroll.append(mpNodeBar(MP.sel, tree));
  wrap.append(body);
  if (!MP.fitted) { MP.fitted = true; requestAnimationFrame(() => { const k = Math.min(1, (scroll.clientWidth - 16) / W, Math.max(0.5, (scroll.clientHeight - 16) / H)); MP.k = Math.max(0.35, Math.round(k * 100) / 100); mpApplyZoom(); }); }
  else mpApplyZoom();
  if (keep) { scroll.scrollLeft = keep[0]; scroll.scrollTop = keep[1]; }
}
function mpApplyZoom() {
  const st = MP.root && MP.root.querySelector('.mpstage'); if (!st) return;
  // the stage fills the visible canvas, so a click anywhere on it can place a node or a label
  const sc = MP.root.querySelector('.mpscroll'); if (sc) { st.style.minWidth = Math.floor((sc.clientWidth - 2) / MP.k) + 'px'; st.style.minHeight = Math.floor((sc.clientHeight - 2) / MP.k) + 'px'; }
  const W = st.offsetWidth, H = st.offsetHeight;
  st.style.setProperty('--mpk', MP.k); st.style.transform = `scale(${MP.k})`; st.style.transformOrigin = '0 0';
  st.style.marginRight = `${-W * (1 - MP.k)}px`; st.style.marginBottom = `${-H * (1 - MP.k)}px`;
  const kb = MP.root.querySelector('.mpk'); if (kb) kb.textContent = Math.round(MP.k * 100) + '%';
  mpPlaceBar();
}
/** #93: the slim bar over the selected idea: colour ▾ | + new idea | ··· (Send to Slides, fold, edit, Delete last). */
function mpNodeBar(id, tree) {
  const doc = MP.doc, n = doc.nodes[id], kids = tree ? (tree.children.get(id) || []).length : 0;
  return slimBar({ label: 'Idea', cls: 'mpnbar',
    colour: { title: 'Colour', cur: n.color || '', list: MP_COLORS, pick: c => mpChange(() => { if (c) n.color = c; else delete n.color; }, id) },
    main: [h('button', { type: 'button', title: doc.kind === 'flow' ? 'New idea joined to this one (Tab)' : 'New idea inside this one (Tab)', 'aria-label': 'Add an idea', onclick: () => mpAdd('child') }, lic('plus')),
      h('button', { type: 'button', class: 'mplkb' + (n.link ? ' on' : ''), title: (n.link ? 'Link: ' + mpLinkInfo(n).where : 'Link to a card or a web address') + ' (Alt+Shift+L)', 'aria-label': n.link ? 'Link: ' + mpLinkInfo(n).where : 'Link', 'aria-haspopup': 'dialog', 'aria-keyshortcuts': 'Alt+Shift+L', onclick: e => mpLinkPop(id, e.currentTarget) }, lic('link'))],
    more: () => [
      ['edit', 'Edit text (F2)', () => mpEdit(id)],
      kids ? ['layout', n.collapsed ? 'Unfold (Space)' : 'Fold (Space)', () => mpFold(id)] : null,
      SLIDES_TOOL ? ['slides', 'Send to Slides', () => mpOpenSend(id)] : null,
      'hr', ['trash', doc.kind === 'flow' ? 'Delete' : 'Delete (with its branch)', () => mpDelete(id), { danger: true }]] });
}
function mpPlaceBar() {
  const sc = MP.root && MP.root.querySelector('.mpscroll'), bar = sc && sc.querySelector(':scope > .mpnbar'), el = sc && sc.querySelector('.mpnode.sel');
  if (bar && el) placeSlimBar(bar, el, sc);
}
function mpZoom(k) {
  if (!k) { const sc = MP.root.querySelector('.mpscroll'), st = MP.root.querySelector('.mpstage'); k = Math.min(1, (sc.clientWidth - 16) / parseFloat(st.style.width), (sc.clientHeight - 16) / parseFloat(st.style.height)); }
  MP.k = Math.max(0.3, Math.min(2, Math.round(k * 100) / 100)); mpApplyZoom();
}
/** The panel beside the map: the selected idea's text, note, colour, lines, and Send to Slides. */
function mpSide() {
  const doc = MP.doc, id = MP.sel, n = id && doc.nodes[id];
  if (MP.pick && mpPickObj(MP.pick)) return mpPickSide();
  if (MP.tool === 'pen') return mpPenSide();
  // #114: the shared inspector (Content, Look, Arrange, Links, Danger); ✕ / Esc closes it, "Details" opens it again
  const redraw = () => { const s = MP.root && MP.root.querySelector('.mpside, .insp-collapsed[data-insp="map"]'); if (s) s.replaceWith(mpSide()); };
  if (INSP_CLOSED.map) return inspectorTab({ tool: 'map', cls: 'mpside-off', onOpen: redraw });
  if (!n) return inspector({ tool: 'map', cls: 'mpside', title: 'This map', onClose: redraw,
    sections: { Content: [h('p', { class: 'tvblurb' }, 'Select an idea to edit it, colour it, add a note or join it to another idea.')] } });
  const text = h('textarea', { class: 'inp mpsidetext', rows: 2, maxLength: 2000, 'aria-label': 'Idea text', placeholder: 'New idea' }); text.value = n.text || '';
  text.addEventListener('input', () => { mpTyping(); n.text = text.value; mpQueue(); mpRedrawSoon(); });
  const note = h('textarea', { class: 'inp', rows: 3, 'aria-label': 'Note', placeholder: 'A note (shown on the idea as ✎)' }); note.value = n.note || '';
  note.addEventListener('input', () => { mpTyping(); if (note.value) n.note = note.value; else delete n.note; mpQueue(); mpRedrawSoon(); });
  const colors = h('div', { class: 'mpcolors', role: 'radiogroup', 'aria-label': 'Colour' }, ...MP_COLORS.map(([c, name]) => h('button', { class: 'mpsw' + ((n.color || '') === c ? ' on' : ''), type: 'button', role: 'radio', 'aria-checked': String((n.color || '') === c), 'aria-label': name, title: name, style: `background:${c || 'var(--paper,#fff)'}`,
    onclick: () => mpChange(() => { if (c) n.color = c; else delete n.color; }, id) })));
  // lines from this idea (label, remove) and joining it to another idea
  const outs = doc.edges.filter(e => e.from === id && doc.nodes[e.to]);
  const lines = h('div', { class: 'mplinks' }, h('div', { class: 'dklab' }, outs.length ? 'Lines from this idea' : 'No lines from this idea yet'));
  for (const e of outs) {
    const lab = h('input', { class: 'inp', value: e.label || '', maxLength: 200, placeholder: 'Label', 'aria-label': `Label of the line to ${doc.nodes[e.to].text || 'New idea'}` });
    lab.addEventListener('input', () => { mpTyping(); if (lab.value) e.label = lab.value; else delete e.label; mpQueue(); mpRedrawSoon(); });
    lines.append(h('div', { class: 'mplinkrow' }, h('span', { class: 'mplinkto' }, '→ ' + (doc.nodes[e.to].text || 'New idea').split('\n')[0].slice(0, 40)), lab,
      h('button', { class: 'btn mpx', type: 'button', 'aria-label': 'Remove this line', title: 'Remove this line', onclick: () => mpChange(() => { doc.edges = doc.edges.filter(x => x !== e); }, id) }, '×')));
  }
  const others = Object.keys(doc.nodes).filter(k => k !== id && !outs.some(e => e.to === k));
  if (others.length) {
    const pick = h('select', { class: 'inp', 'aria-label': 'Join to another idea' }, h('option', { value: '' }, 'Join to…'), ...others.map(k => h('option', { value: k }, (doc.nodes[k].text || 'New idea').split('\n')[0].slice(0, 50))));
    pick.addEventListener('change', () => { const to = pick.value; if (!to) return; mpChange(() => { doc.edges.push({ id: uid(), from: id, to }); }, id); });
    lines.append(pick);
  }
  const uses = SLIDES_TOOL ? backlinkChip(id) : null;
  return inspector({ tool: 'map', cls: 'mpside', title: 'Selected idea', label: 'Selected idea', sub: id === doc.rootId ? 'Central idea' : 'Idea', onClose: redraw, sections: {
    Content: [h('label', { class: 'dklab' }, 'Text', text), h('label', { class: 'dklab' }, 'Note', note)],
    Look: [h('div', { class: 'dklab' }, 'Colour', colors), mpShapeRow(n, id)],
    Links: [mpLinkRow(n, id), lines, SLIDES_TOOL ? h('div', { class: 'dkbtns' }, h('button', { class: 'btn', type: 'button', onclick: () => mpOpenSend(id) }, il('slides', 'Send to Slides')), uses) : null],
    Danger: [h('div', { class: 'dkbtns' }, h('button', { class: 'btn danger', type: 'button', onclick: () => mpDelete(id) }, doc.kind === 'flow' ? il('trash', 'Delete') : il('trash', 'Delete (with its branch)')))] } });
}
let mpRedrawT = 0;
function mpRedrawSoon() { clearTimeout(mpRedrawT); mpRedrawT = setTimeout(() => { const a = document.activeElement, inSide = a && a.closest && a.closest('.mpside'); if (!inSide) return drawMap(); mpRedrawStage(); }, 250); }
/** Redraw the map but keep the side panel (and its focus) as it is. */
function mpRedrawStage() { const side = MP.root.querySelector('.mpside'); drawMap(); const fresh = MP.root.querySelector('.mpside'); if (side && fresh) fresh.replaceWith(side); }
function mpFocus(id) { const el = MP.root && id && MP.root.querySelector(`.mpnode[data-id="${CSS.escape(id)}"]`); if (el) { el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } }
function mpSelect(id, focus = true) { MP.sel = id; MP.pick = null; drawMap(); if (focus) mpFocus(id); }

/* --- keys on an idea --- */
function mpKey(e, id) {
  if (MP.editing) return;
  const doc = MP.doc, mod = e.ctrlKey || e.metaKey, k = (e.key || '').toLowerCase();
  if (mod && (k === 'z' || k === 'y')) { e.preventDefault(); return mpHistory(k === 'y' || e.shiftKey ? 'redo' : 'undo'); }
  if (e.altKey && e.shiftKey && !mod && (e.code === 'KeyL' || e.code === 'KeyO')) { e.preventDefault(); e.stopPropagation(); return e.code === 'KeyO' && MP.doc.nodes[id].link ? mpLinkOpen(id) : mpLinkPop(id); } // #29
  if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); return mpAdd('child'); }
  if (e.key === 'Tab' && e.shiftKey) { e.preventDefault(); const p = mpParent(id); if (p) mpSelect(p); return; }
  if (e.key === 'Enter') { e.preventDefault(); return mpAdd(mpParent(id) ? 'sibling' : 'child'); }
  if (e.key === 'F2') { e.preventDefault(); return mpEdit(id); }
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); return mpDelete(id); }
  if (e.key === ' ') { e.preventDefault(); return mpFold(id); }
  if (e.key === 'Escape') { e.preventDefault(); const b = MP.root.querySelector('.mprail [data-tool=select]'); b && b.focus(); return; }
  if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); return mpOrder(id, e.key === 'ArrowUp' ? -1 : 1); }
  if (e.key.startsWith('Arrow')) { e.preventDefault(); const t = mpNearest(id, e.key); if (t) mpSelect(t); return; }
  if (e.key.length === 1 && !mod && !e.altKey) { e.preventDefault(); return mpEdit(id, { text: e.key }); }
}
const mpParent = id => MP.doc.kind === 'flow' ? (MP.doc.edges.find(e => e.to === id && MP.doc.nodes[e.from]) || {}).from : mpTree(MP.doc).parent.get(id);
/** The idea nearest in the direction of the arrow. */
function mpNearest(id, key) {
  const pos = MP.L.pos, p = pos.get(id); if (!p) return null;
  // in a tidy mind map the arrows follow the tree: into the first child, back to the parent, along the siblings
  if (MP.doc.kind !== 'flow' && MP.L.dir !== 'radial') {
    const right = MP.L.dir === 'right', t = mpTree(MP.doc), fwd = right ? 'ArrowRight' : 'ArrowDown', bwd = right ? 'ArrowLeft' : 'ArrowUp';
    const kids = (t.children.get(id) || []).filter(k => pos.has(k)), par = t.parent.get(id);
    if (key === fwd) { if (kids.length) return kids[0]; }
    else if (key === bwd) { if (par) return par; }
    else { const sibs = par ? (t.children.get(par) || []) : t.roots, i = sibs.indexOf(id), j = i + ((key === 'ArrowUp' || key === 'ArrowLeft') ? -1 : 1); if (sibs[j] && pos.has(sibs[j])) return sibs[j]; }
  }
  const c = q => ({ x: q.x + q.w / 2, y: q.y + q.h / 2 }), a = c(p), dx = { ArrowLeft: -1, ArrowRight: 1 }[key] || 0, dy = { ArrowUp: -1, ArrowDown: 1 }[key] || 0;
  let best = null, bestS = Infinity;
  for (const [k, q] of pos) { if (k === id) continue; const b = c(q), vx = b.x - a.x, vy = b.y - a.y, along = vx * dx + vy * dy, cross = Math.abs(dx ? vy : vx); if (along <= 4 || cross > along * 2) continue; const s = along + cross * 2.5; if (s < bestS) { bestS = s; best = k; } }
  return best;
}
function mpAdd(how) {
  const doc = MP.doc, sel = MP.sel && doc.nodes[MP.sel] ? MP.sel : null, id = uid();
  mpPush();
  doc.nodes[id] = { text: '' };
  if (how === 'child' && sel) { doc.edges.push({ id: uid(), from: sel, to: id }); if (doc.nodes[sel].collapsed) delete doc.nodes[sel].collapsed; }
  else if (how === 'sibling' && sel) { const p = mpParent(sel); if (p) { const i = doc.edges.findIndex(e => e.to === sel && e.from === p); doc.edges.splice(i + 1, 0, { id: uid(), from: p, to: id }); } }
  if (!doc.rootId) doc.rootId = id;
  MP.sel = id; mpQueue(); drawMap(); mpEdit(id, { fresh: true });
}
function mpDelete(id) {
  const doc = MP.doc, gone = doc.kind === 'flow' ? new Set([id]) : mpBranch(doc, id);
  const p = mpParent(id);
  mpChange(() => { for (const k of gone) delete doc.nodes[k]; doc.edges = doc.edges.filter(e => !gone.has(e.from) && !gone.has(e.to)); if (gone.has(doc.rootId)) delete doc.rootId; MP.sel = p && doc.nodes[p] ? p : (Object.keys(doc.nodes)[0] || null); }, MP.sel);
  mpFocus(MP.sel);
  toast(gone.size > 1 ? `${gone.size} ideas deleted` : 'Idea deleted', 'Undo', () => mpHistory('undo'), 8000);
}
function mpFold(id) {
  const doc = MP.doc; if (doc.kind === 'flow' || !(mpTree(doc).children.get(id) || []).length) return;
  mpChange(() => { if (doc.nodes[id].collapsed) delete doc.nodes[id].collapsed; else doc.nodes[id].collapsed = true; }, id);
}
/** Alt+↑↓: an idea earlier or later among the ideas next to it (the order of the lines from its parent). */
function mpOrder(id, dir) {
  const doc = MP.doc, p = mpParent(id); if (!p) return;
  const sibs = doc.edges.filter(e => e.from === p), i = sibs.findIndex(e => e.to === id), j = i + dir; if (i < 0 || j < 0 || j >= sibs.length) return;
  mpChange(() => { const a = doc.edges.indexOf(sibs[i]), b = doc.edges.indexOf(sibs[j]); [doc.edges[a], doc.edges[b]] = [doc.edges[b], doc.edges[a]]; }, id);
}

/* --- editing an idea in place --- */
function mpEdit(id, { text, fresh = false, select = false } = {}) {
  const el = MP.root.querySelector(`.mpnode[data-id="${CSS.escape(id)}"]`); if (!el) return;
  const n = MP.doc.nodes[id];
  if (!fresh && !select) mpPush();
  MP.editing = { id, fresh: fresh || select, before: n.text || '' };
  const ta = h('textarea', { class: 'mpedit', 'aria-label': 'Idea text', maxLength: 2000, placeholder: 'New idea' }); ta.value = text != null ? text : (n.text || '');
  el.classList.add('editing'); el.append(ta); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
  ta.addEventListener('input', () => { n.text = ta.value; mpQueue(); });
  ta.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); mpCommit(); }
    else if (e.key === 'Tab') { e.preventDefault(); mpCommit(false); mpAdd(e.shiftKey ? 'sibling' : 'child'); }
    else if (e.key === 'Escape') { e.preventDefault(); mpCancel(); }
  });
  ta.addEventListener('blur', () => { if (MP.editing && MP.editing.id === id) mpCommit(false); });
}
function mpCommit(focus = true) { const ed = MP.editing; if (!ed) return; MP.editing = null; mpQueue(); drawMap(); if (focus) mpFocus(ed.id); }
function mpCancel() {
  const ed = MP.editing; if (!ed) return; MP.editing = null;
  if (ed.fresh && MP.undo.length) { mpHistory('undo'); MP.redo.pop(); return; } // a new idea: as if never added
  MP.doc.nodes[ed.id].text = ed.before; if (MP.undo.length) MP.undo.pop(); mpQueue(); drawMap(); mpFocus(ed.id);
}

/* --- dragging an idea to place it by hand --- */
function mpPointer(e, id, el) {
  if (e.button !== 0 || e.target.closest('textarea, button, a')) return;
  if (MP.tool && MP.tool !== 'select') { if (MP.tool === 'connector') mpConnectFrom(e, id); return; }
  if (MP.pick) { MP.pick = null; const s = MP.root.querySelector('.mpside'); if (s) s.replaceWith(mpSide()); MP.root.querySelectorAll('.picked').forEach(x => x.classList.remove('picked')); }
  if (MP.editing && MP.editing.id !== id) mpCommit(false);
  if (MP.sel !== id) { MP.sel = id; el.classList.add('sel'); MP.root.querySelectorAll('.mpnode.sel').forEach(x => { if (x !== el) x.classList.remove('sel'); }); }
  const p = MP.L.pos.get(id); if (!p) return;
  const sx = e.clientX, sy = e.clientY, ox = parseFloat(el.style.left), oy = parseFloat(el.style.top); let moved = false;
  el.setPointerCapture && el.setPointerCapture(e.pointerId);
  const move = ev => { const dx = (ev.clientX - sx) / MP.k, dy = (ev.clientY - sy) / MP.k; if (!moved && Math.hypot(dx, dy) < 4) return; if (!moved) { moved = true; mpPush(); } el.style.left = ox + dx + 'px'; el.style.top = oy + dy + 'px'; el.classList.add('dragging'); };
  const up = ev => {
    el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
    if (!moved) { drawMap(); mpFocus(id); return; }
    const dx = (ev.clientX - sx) / MP.k, dy = (ev.clientY - sy) / MP.k, n = MP.doc.nodes[id];
    n.x = Math.round(p.x + MP.L.x0 + dx); n.y = Math.round(p.y + MP.L.y0 + dy);
    // the other ideas keep their places: pin them where they are drawn now
    for (const [k, q] of MP.L.pos) { const m = MP.doc.nodes[k]; if (k !== id && !Number.isFinite(m.x)) { m.x = Math.round(q.x + MP.L.x0); m.y = Math.round(q.y + MP.L.y0); } }
    mpQueue(); drawMap(); mpFocus(id);
  };
  el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}

/* --- undo, saving --- */
function mpPush() { MP.undo.push(JSON.stringify(MP.doc)); if (MP.undo.length > 120) MP.undo.shift(); MP.redo.length = 0; }
function mpTyping() { if (!MP.typingT) mpPush(); clearTimeout(MP.typingT); MP.typingT = setTimeout(() => { MP.typingT = 0; }, 800); }
function mpChange(fn, focusId) { mpPush(); fn(); mpQueue(); drawMap(); if (focusId) mpFocus(focusId); }
function mpQueue() { clearTimeout(MP.saveT); MP.saveT = setTimeout(mpSave, 400); }
async function mpSave() {
  clearTimeout(MP.saveT); MP.saveT = 0; const st = store.tools; if (!st || !MP.doc) return;
  const n = await putOpenDoc('maps', MP.doc, 'map'); if (!n || MP.doc.id !== n.id) return;
  MP.doc.rev = n.rev; MP.doc.updatedAt = n.updatedAt;
}
function mpHistory(which) {
  const from = which === 'undo' ? MP.undo : MP.redo, to = which === 'undo' ? MP.redo : MP.undo, prev = from.pop(); if (!prev) return;
  clearTimeout(MP.typingT); MP.typingT = 0; MP.editing = null;
  to.push(JSON.stringify(MP.doc)); MP.doc = { ...JSON.parse(prev), rev: MP.doc.rev }; if (MP.pick && !mpPickObj(MP.pick)) MP.pick = null; if (!MP.doc.nodes[MP.sel]) MP.sel = MP.doc.rootId || Object.keys(MP.doc.nodes)[0] || null;
  mpQueue(); drawMap(); mpFocus(MP.sel);
}
async function mpLeave() { if (MP.editing) mpCommit(false); if (MP.saveT) await mpSave(); MP.root = null; MP.L = null; toolDocOpen = null; renderTool(); }

/* --- Send to Slides: an idea and its branch become one slide item (a copy that remembers its source) --- */
/** What a slide keeps of a branch: boxes and lines laid out tidily, drawn as a picture by the Slides tool. */
function mpSnapshot(doc, nodeId) {
  if (!doc || !doc.nodes[nodeId]) return null;
  const keep = mpBranch(doc, nodeId), ids = [...keep].slice(0, 120), set = new Set(ids), nodes = {};
  for (const id of ids) { const n = doc.nodes[id]; nodes[id] = { text: n.text || '' }; if (n.color) nodes[id].color = n.color; if (n.shape) nodes[id].shape = n.shape; }
  const sub = { kind: doc.kind, direction: doc.direction, nodes, edges: doc.edges.filter(e => set.has(e.from) && set.has(e.to) && e.to !== nodeId), rootId: nodeId };
  const L = mpLayout(sub, { manual: false }), idx = new Map(ids.map((id, i) => [id, i]));
  const out = ids.filter(id => L.pos.has(id)).map(id => { const p = L.pos.get(id), b = mpBox(nodes[id], id === nodeId), o = { x: p.x + MP_PAD / 2, y: p.y + MP_PAD / 2, w: p.w, h: p.h, lines: b.lines }; if (nodes[id].color) o.color = nodes[id].color; if (nodes[id].shape) o.shape = nodes[id].shape; if (id === nodeId) o.top = true; return o; });
  const lines = L.lines.filter(l => idx.has(l.from) && idx.has(l.to)).map(l => { const o = { from: idx.get(l.from), to: idx.get(l.to) }; if (l.back) o.back = true; if (l.cross) o.cross = true; if (l.arrow) o.arrow = true; if (l.label) o.label = l.label; return o; });
  const W = Math.round(L.W + MP_PAD), H = Math.round(L.H + MP_PAD);
  return { type: 'map', w: W, h: H, content: { title: doc.title || '', kind: doc.kind || 'mind', dir: L.dir, nodes: out, lines } };
}
/** A number that changes when the branch changes (the slide item's srcRev for map sources). */
function mpRev(snap) { const s = JSON.stringify(snap ? snap.content : null); let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; } return x; }
/** The static picture of a map snapshot (used inside slide items). */
function mpSnapshotEl(c, W, H) {
  const el = h('div', { class: 'dk-map' }), boxes = new Map(), nodes = Array.isArray(c.nodes) ? c.nodes : [];
  nodes.forEach((n, i) => boxes.set(i, { x: +n.x || 0, y: +n.y || 0, w: +n.w || 100, h: +n.h || 40 }));
  const lines = (Array.isArray(c.lines) ? c.lines : []).map(l => ({ from: l.from, to: l.to, back: !!l.back, cross: !!l.cross, arrow: !!l.arrow, label: typeof l.label === 'string' ? l.label : '' }));
  el.append(mpLinesSvg(lines, boxes, ['right', 'down', 'radial'].includes(c.dir) ? c.dir : 'right', W, H, 'mpA' + Math.random().toString(36).slice(2, 8)));
  nodes.forEach((n, i) => { const b = boxes.get(i); const shp = ['rect', 'rounded', 'diamond', 'circle', 'terminal'].includes(n.shape) ? n.shape : 'rounded'; el.append(h('div', { class: 'mpnode snap sh-' + shp + (n.top ? ' root' : ''), style: `left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px;${typeof n.color === 'string' && /^#[0-9a-f]{3,8}$/i.test(n.color) ? 'background:' + n.color : ''}` },
    h('span', { class: 'mptext' }, (Array.isArray(n.lines) ? n.lines : []).filter(s => typeof s === 'string').join('\n')))); });
  return el;
}
async function mpOpenSend(id) {
  const st = store.tools; if (!st) return;
  if (MP.editing) mpCommit(false); if (MP.saveT) await mpSave();
  const doc = MP.doc, n = mpBranch(doc, id).size;
  const decks = (await st.toolDocs('decks')).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const pick = h('select', { class: 'inp', 'aria-label': 'Deck' }, h('option', { value: '' }, '＋ A new deck'), ...decks.map((d, i) => h('option', { value: d.id, selected: i === 0 }, `${d.title || 'Untitled deck'} (${plural(d.slides.length, 'slide')})`)));
  const newName = h('input', { class: 'inp', value: `${doc.title || 'Map'} — slides`, maxLength: 200, 'aria-label': 'Name of the new deck' });
  const nameRow = h('label', { class: 'dklab' }, 'New deck name', newName); nameRow.hidden = !!pick.value;
  pick.addEventListener('change', () => { nameRow.hidden = !!pick.value; });
  const title = h('input', { class: 'inp', value: String(doc.nodes[id].text || '').split('\n')[0].slice(0, 200), maxLength: 200, 'aria-label': 'Slide title' });
  const go = h('button', { class: 'btn pri', type: 'button' }, il('slides', 'Send'));
  const close = modal('Send to Slides', h('div', { class: 'sendbox' },
    h('p', { style: 'margin-top:0' }, `This idea${n > 1 ? ` and the ${plural(n - 1, 'idea')} that come from it` : ''} become one new slide at the end of the deck. The slide keeps a copy: when you change them here, it says “Source changed” until you update it.`),
    n > 120 ? h('p', { class: 'warn' }, `A slide has room for the first 120 of these ${n} ideas. Send smaller parts for the rest; your map keeps everything.`) : null,
    h('label', { class: 'dklab' }, 'Deck', pick), nameRow, h('label', { class: 'dklab' }, 'Slide title', title)),
    [h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), go]);
  go.onclick = async () => { go.disabled = true; const r = await mpSendToSlides(id, { deckId: pick.value, deckTitle: newName.value, title: title.value }); close();
    if (r) { drawMap(); mpFocus(id); toast(`Sent to “${r.deck.title || 'Untitled deck'}” as slide ${r.index + 1}`, 'Open', () => openDeckAt(r.deck.id, r.index), 8000); } };
  setTimeout(() => go.focus(), 0);
}
async function mpSendToSlides(nodeId, { deckId = '', deckTitle = '', title = '' } = {}) {
  const st = store.tools, snap = mpSnapshot(MP.doc, nodeId); if (!st || !snap) return null;
  let deck = deckId ? await st.toolDoc('decks', deckId) : null;
  if (!deck || deck.deletedAt) deck = { id: uid(), title: deckTitle || `${MP.doc.title || 'Map'} — slides`, spaceId: null, tags: [], size: '16:9', frozen: false, slides: [] };
  const [CW, CH] = DECK_PX[deck.size] || DECK_PX['16:9'], k = Math.min(1.6, (CW - 160) / snap.w, (CH - 160) / snap.h), w = Math.round(snap.w * k), hh = Math.round(snap.h * k), now = Date.now(), iid = uid();
  const item = { id: iid, x: Math.round((CW - w) / 2), y: Math.round((CH - hh) / 2), w, h: hh, ref: { tool: 'map', doc: MP.doc.id, part: nodeId, snapshot: snap, srcRev: mpRev(snap), takenAt: now } };
  deck.slides = [...deck.slides, { id: uid(), title: title.slice(0, 200), items: [item] }];
  const saved = await st.putToolDoc('decks', deck); if (!saved) { toast('The slide could not be made.'); return null; }
  await st.putLink({ id: 'ln-' + uid(), from: { tool: 'map', doc: MP.doc.id, part: nodeId }, to: { tool: 'slides', doc: saved.id, part: iid }, mode: 'send', at: now });
  await refreshBacklinks();
  return { deck: saved, index: saved.slides.length - 1 };
}

/* --- Make a Map from a board (a copy; each idea remembers its card) --- */
async function mapFromBoard() {
  const st = store.tools; if (!st) return;
  await saveNow(); await saveChain;
  const { nodes, edges } = await boardModel(), T = store.v2api.tree, tree = T.outlineTree(nodes, edges, sizeOnBoard);
  const rootId = uid(), mnodes = { [rootId]: { text: boardTitle(cur) } }, medges = [], from = []; let count = 1, left = 0; // #139: chains of any length; past 1,000 ideas it says what was left out
  const walk = (id, parent) => {
    const c = S.cards[id]; if (!c) return; if (count >= 1000) { left++; (tree.children.get(id) || []).forEach(k => walk(k, parent)); return; } count++;
    const text = c.type === 'board' ? boardTitle(c.id) : String(c[outlineKey(c)] || c.text || c.url || '').split('\n')[0].slice(0, 300);
    const nid = uid(), n = { text }; if (c.type === 'note' && NOTE_COLORS[c.color] && /^#[0-9a-f]{6}$/i.test(NOTE_COLORS[c.color]) && c.color !== 'white') n.color = NOTE_COLORS[c.color];
    mnodes[nid] = n; medges.push({ id: uid(), from: parent, to: nid }); from.push([c.id, nid]);
    if (c.type === 'todo') (c.items || []).forEach(x => { if (count >= 1000) return left++; count++; const t = uid(); mnodes[t] = { text: (x.d ? '☑ ' : '☐ ') + (x.t || '') }; medges.push({ id: uid(), from: nid, to: t }); });
    (tree.children.get(id) || []).forEach(k => walk(k, nid));
  };
  tree.roots.forEach(id => walk(id, rootId));
  const d = await st.putToolDoc('maps', { id: uid(), title: boardTitle(cur), spaceId: null, tags: [], kind: 'mind', direction: 'right', nodes: mnodes, edges: medges, rootId });
  if (!d) return toast('The map could not be made.');
  const now = Date.now();
  for (const [cid, nid] of from) await st.putLink({ id: 'ln-' + uid(), from: { tool: 'board', doc: cur, part: cid }, to: { tool: 'map', doc: d.id, part: nid }, mode: 'copy', at: now });
  MP.sel = rootId; await setTool('map'); toolDocOpen = d.id; await renderTool();
  toast(left ? `Made a map from “${boardTitle(cur)}”. A map holds 1,000 ideas, so ${left} ${left === 1 ? 'thing was' : 'things were'} left out. The board is unchanged.` : `Made a map from “${boardTitle(cur)}” — the board is unchanged.`, null, null, left ? 12000 : undefined);
}

$('#makeMapBtn').addEventListener('click', () => { $('#moreMenu').hidden = true; if (!store.tools) return toast('Maps aren’t available here yet.'); mapFromBoard(); });
