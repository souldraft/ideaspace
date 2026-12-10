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
