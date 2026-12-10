// Trees over a board's v2 nodes, for the Outline and Map views. Pure: no DOM, no storage (runs in Node too).
//   outlineTree(nodes, edges, size)  slides/groups contain the cards inside them; connected ideas nest under the
//                                    card they come from; everything in reading order.
//   mapTree(nodes, edges)            only ideas joined by lines: each idea under the first line that leads to it.
//   layoutTree(tree, size, opts)     tidy tree positions (left-to-right or top-down), no overlaps.
// `size(id)` gives { w, h } for a node (the views pass measured sizes; tests pass fixed ones).

const isFrame = n => n.type === 'frame';
const center = (n, s) => ({ x: (n.x || 0) + s.w / 2, y: (n.y || 0) + s.h / 2 });
const area = (n, s) => s.w * s.h;
/** Reading order: rows (top to bottom, 40 px bands), then left to right; slides by their number first. */
export function readingOrder(a, b) {
  const sa = a.content && a.content.role === 'slide', sb = b.content && b.content.role === 'slide';
  if (sa && sb) return (a.order ?? 0) - (b.order ?? 0);
  if (sa !== sb) return sa ? -1 : 1;
  const ra = Math.floor((a.y || 0) / 40), rb = Math.floor((b.y || 0) / 40);
  return ra - rb || (a.x || 0) - (b.x || 0) || (a.id < b.id ? -1 : 1);
}

function forest(ids, parentOf, byId) {
  const children = new Map(), roots = [];
  for (const id of ids) {
    const p = parentOf.get(id);
    if (p && byId.has(p)) { let l = children.get(p); if (!l) children.set(p, l = []); l.push(id); } else roots.push(id);
  }
  const sort = list => list.sort((a, b) => readingOrder(byId.get(a), byId.get(b)));
  sort(roots); for (const l of children.values()) sort(l);
  return { roots, children, parent: parentOf };
}

/** Parent from lines: the first line (in line order) that leads to a node, skipping any that would make a loop. */
function lineParents(ids, edges, allowed = () => true) {
  const set = new Set(ids), parent = new Map();
  const wouldLoop = (child, p) => { let x = p, guard = 0; while (x && guard++ < 10000) { if (x === child) return true; x = parent.get(x); } return false; };
  for (const e of edges) {
    if (!set.has(e.from) || !set.has(e.to) || e.from === e.to || parent.has(e.to)) continue;
    if (!allowed(e.from, e.to) || wouldLoop(e.to, e.from)) continue;
    parent.set(e.to, e.from);
  }
  return parent;
}

export function outlineTree(nodes, edges, size) {
  const live = nodes.filter(n => !n.deletedAt && n.type !== 'draw'), byId = new Map(live.map(n => [n.id, n]));
  const frames = live.filter(isFrame).map(f => ({ f, s: size(f.id) })).sort((a, b) => area(a.f, a.s) - area(b.f, b.s));
  const containerOf = new Map();
  for (const n of live) {
    const s = size(n.id), c = center(n, s);
    const hit = frames.find(({ f, s: fs }) => f.id !== n.id && area(f, fs) > area(n, s) && c.x > f.x && c.x < f.x + fs.w && c.y > f.y && c.y < f.y + fs.h);
    if (hit) containerOf.set(n.id, hit.f.id);
  }
  // lines only nest ideas that are in the same slide/group (or both loose)
  const parent = lineParents(live.filter(n => !isFrame(n)).map(n => n.id), edges, (a, b) => containerOf.get(a) === containerOf.get(b));
  for (const [id, f] of containerOf) if (!parent.has(id)) parent.set(id, f);
  return forest(live.map(n => n.id), parent, byId);
}

export function mapTree(nodes, edges) {
  const live = nodes.filter(n => !n.deletedAt), byId = new Map(live.map(n => [n.id, n]));
  const linked = new Set(); for (const e of edges) if (byId.has(e.from) && byId.has(e.to) && e.from !== e.to) { linked.add(e.from); linked.add(e.to); }
  const ids = [...linked];
  return forest(ids, lineParents(ids, edges), byId);
}

/** Every id in the tree, parents before children (depth first, in order). */
export function walk(tree, fn) {
  const go = (id, depth) => { fn(id, depth); for (const k of tree.children.get(id) || []) go(k, depth + 1); };
  tree.roots.forEach(r => go(r, 0));
}

/**
 * Tidy tree layout. direction 'right': depth goes left to right, siblings stack downwards; 'down': the other way.
 * Returns Map(id -> { x, y, w, h }) starting at (0, 0). Leaves are placed one after another; a parent is centred on
 * its children, so nothing overlaps.
 */
export function layoutTree(tree, size, { direction = 'right', gapMain = 70, gapCross = 24 } = {}) {
  const right = direction === 'right', pos = new Map();
  const main = s => (right ? s.w : s.h), cross = s => (right ? s.h : s.w);
  const depthSize = [];
  walk(tree, (id, d) => { depthSize[d] = Math.max(depthSize[d] || 0, main(size(id))); });
  const depthAt = []; depthSize.reduce((acc, v, i) => { depthAt[i] = acc; return acc + v + gapMain; }, 0);
  let next = 0;
  const place = (id, d) => {
    const s = size(id), kids = tree.children.get(id) || [];
    let c;
    if (!kids.length) { c = next; next += cross(s) + gapCross; }
    else {
      const placed = kids.map(k => place(k, d + 1));
      const first = placed[0], last = placed[placed.length - 1];
      c = (first.c + last.c + last.size) / 2 - cross(s) / 2;
      if (c < first.c - cross(s)) c = first.c; // very tall parent: align with first child
      next = Math.max(next, c + cross(s) + gapCross);
    }
    const m = depthAt[d];
    pos.set(id, right ? { x: m, y: c, w: s.w, h: s.h } : { x: c, y: m, w: s.w, h: s.h });
    return { c, size: cross(s) };
  };
  tree.roots.forEach(r => { place(r, 0); next += gapCross * 2; });
  return pos;
}

/**
 * Radial mind map: each root in the middle of its own disc, its ideas on rings around it (one ring per level),
 * each branch getting an angle in proportion to its number of leaves. Several roots sit side by side.
 * Returns Map(id -> { x, y, w, h }) starting at (0, 0).
 */
export function radialLayout(tree, size, { ring = 210 } = {}) {
  const pos = new Map(), leaves = new Map();
  walk(tree, id => { const s = size(id); ring = Math.max(ring, Math.max(s.w, s.h) + 60); }); // rings far enough apart for the widest card
  const count = id => { const k = tree.children.get(id) || []; const n = k.length ? k.reduce((a, c) => a + count(c), 0) : 1; leaves.set(id, n); return n; };
  let offset = 0;
  for (const r of tree.roots) {
    count(r);
    const local = new Map(); let maxR = 0;
    const place = (id, depth, a0, a1) => {
      const s = size(id), a = (a0 + a1) / 2, rad = depth * ring + (depth ? Math.max(s.w, s.h) * 0.25 : 0);
      local.set(id, { cx: Math.cos(a) * rad, cy: Math.sin(a) * rad, w: s.w, h: s.h });
      maxR = Math.max(maxR, rad + Math.max(s.w, s.h) / 2);
      let start = a0; const kids = tree.children.get(id) || [], total = leaves.get(id);
      for (const k of kids) { const span = (a1 - a0) * leaves.get(k) / total; place(k, depth + 1, start, start + span); start += span; }
    };
    place(r, 0, -Math.PI, Math.PI);
    let minX = Infinity, minY = Infinity, maxX = -Infinity;
    for (const p of local.values()) { minX = Math.min(minX, p.cx - p.w / 2); minY = Math.min(minY, p.cy - p.h / 2); maxX = Math.max(maxX, p.cx + p.w / 2); }
    for (const [id, p] of local) pos.set(id, { x: Math.round(p.cx - p.w / 2 - minX + offset), y: Math.round(p.cy - p.h / 2 - minY), w: p.w, h: p.h });
    offset += maxX - minX + 80;
  }
  return pos;
}

/**
 * Flow: the ideas joined by lines as a graph (loops allowed), in layers along the direction of the lines.
 * Lines that close a loop are reported in `back` (they are drawn but don't push ideas further along).
 * Returns { pos: Map(id -> { x, y, w, h }), back: Set(edge ids) }.
 */
export function flowLayout(nodes, edges, size, { direction = 'right', gapMain = 80, gapCross = 28 } = {}) {
  const live = new Set(nodes.filter(n => !n.deletedAt).map(n => n.id)), byId = new Map(nodes.map(n => [n.id, n]));
  const es = edges.filter(e => live.has(e.from) && live.has(e.to) && e.from !== e.to);
  const ids = [...new Set(es.flatMap(e => [e.from, e.to]))].sort((a, b) => readingOrder(byId.get(a), byId.get(b)));
  const out = new Map(ids.map(id => [id, []])), back = new Set();
  // find lines that close a loop (depth-first, starting from ideas in reading order)
  const state = new Map();
  const dfs = id => {
    state.set(id, 1);
    for (const e of es) if (e.from === id) { const s = state.get(e.to); if (s === 1) back.add(e.id); else if (!s) dfs(e.to); }
    state.set(id, 2);
  };
  ids.forEach(id => { if (!state.get(id)) dfs(id); });
  const fwd = es.filter(e => !back.has(e.id));
  for (const e of fwd) out.get(e.from).push(e.to);
  // layer = longest path from a start idea
  const layer = new Map(), indeg = new Map(ids.map(id => [id, 0]));
  fwd.forEach(e => indeg.set(e.to, indeg.get(e.to) + 1));
  const queue = ids.filter(id => !indeg.get(id)); queue.forEach(id => layer.set(id, 0));
  while (queue.length) { const id = queue.shift(); for (const k of out.get(id)) { layer.set(k, Math.max(layer.get(k) || 0, layer.get(id) + 1)); indeg.set(k, indeg.get(k) - 1); if (!indeg.get(k)) queue.push(k); } }
  const layers = []; for (const id of ids) { const l = layer.get(id) || 0; (layers[l] = layers[l] || []).push(id); }
  // order inside layers: two passes of the average position of the ideas that lead in
  const index = new Map(); layers.forEach(L => L.forEach((id, i) => index.set(id, i)));
  const ins = new Map(ids.map(id => [id, []])); fwd.forEach(e => ins.get(e.to).push(e.from));
  for (let pass = 0; pass < 2; pass++) for (let l = 1; l < layers.length; l++) {
    const L = layers[l], bary = id => { const p = ins.get(id); return p.length ? p.reduce((a, q) => a + index.get(q), 0) / p.length : index.get(id); };
    L.sort((a, b) => bary(a) - bary(b)); L.forEach((id, i) => index.set(id, i));
  }
  const right = direction === 'right', main = s => (right ? s.w : s.h), cross = s => (right ? s.h : s.w);
  const lsize = layers.map(L => Math.max(...L.map(id => main(size(id))))), lspan = layers.map(L => L.reduce((a, id) => a + cross(size(id)), 0) + gapCross * (L.length - 1));
  const span = Math.max(...lspan), pos = new Map();
  let m = 0;
  layers.forEach((L, l) => {
    let c = (span - lspan[l]) / 2;
    for (const id of L) { const s = size(id); pos.set(id, right ? { x: m, y: c, w: s.w, h: s.h } : { x: c, y: m, w: s.w, h: s.h }); c += cross(s) + gapCross; }
    m += lsize[l] + gapMain;
  });
  return { pos, back };
}
