// Outline and Map trees, and the tidy layout.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { outlineTree, mapTree, layoutTree, walk, readingOrder } from '../../app/js/layout/tree.js';

const N = (id, x, y, extra = {}) => ({ id, type: 'note', x, y, w: 100, h: 40, content: {}, ...extra });
const size = id => ({ w: id.startsWith('f') ? 500 : 100, h: id.startsWith('f') ? 300 : 40 });
const flat = t => { const out = []; walk(t, (id, d) => out.push('  '.repeat(d) + id)); return out; };

test('outline: slides in order contain their cards; loose cards in reading order; lines nest ideas', () => {
  const nodes = [
    { id: 'f2', type: 'frame', x: 0, y: 1000, w: 500, h: 300, order: 2, content: { role: 'slide' } },
    { id: 'f1', type: 'frame', x: 0, y: 0, w: 500, h: 300, order: 1, content: { role: 'slide' } },
    N('a', 50, 50), N('b', 300, 50), N('c', 50, 1100),
    N('loose2', 900, 400), N('loose1', 900, 100),
    N('child', 900, 200),
    { id: 'pen', type: 'draw', x: 1, y: 1 },
    N('gone', 5, 5, { deletedAt: 1 }),
  ];
  const edges = [{ from: 'loose1', to: 'child' }, { from: 'a', to: 'loose2' }]; // a -> loose2 crosses a slide edge: not nested
  assert.deepEqual(flat(outlineTree(nodes, edges, size)), ['f1', '  a', '  b', 'f2', '  c', 'loose1', '  child', 'loose2']);
});

test('outline: a group inside a slide nests inside it', () => {
  const nodes = [
    { id: 'f1', type: 'frame', x: 0, y: 0, w: 500, h: 300, content: { role: 'slide' }, order: 1 },
    { id: 'fg', type: 'frame', x: 20, y: 20, w: 200, h: 150, content: { role: 'group' } },
    N('in', 40, 40),
  ];
  const sz = id => (id === 'fg' ? { w: 200, h: 150 } : size(id));
  assert.deepEqual(flat(outlineTree(nodes, [], sz)), ['f1', '  fg', '    in']);
});

test('map: only connected ideas, first line wins, loops are broken', () => {
  const nodes = [N('r', 0, 0), N('x', 200, 0), N('y', 200, 100), N('z', 400, 0), N('alone', 0, 500)];
  const edges = [{ from: 'r', to: 'x' }, { from: 'r', to: 'y' }, { from: 'x', to: 'z' }, { from: 'y', to: 'z' }, { from: 'z', to: 'r' }];
  assert.deepEqual(flat(mapTree(nodes, edges)), ['r', '  x', '    z', '  y']);
});

test('layout: no two boxes overlap; parents sit centred on their children; both directions', () => {
  const nodes = [N('r', 0, 0)]; const edges = [];
  for (let i = 0; i < 6; i++) { nodes.push(N('c' + i, 0, i)); edges.push({ from: 'r', to: 'c' + i }); for (let j = 0; j < i % 3; j++) { nodes.push(N(`g${i}${j}`, 0, i * 10 + j)); edges.push({ from: 'c' + i, to: `g${i}${j}` }); } }
  const t = mapTree(nodes, edges);
  for (const direction of ['right', 'down']) {
    const pos = layoutTree(t, () => ({ w: 120, h: 50 }), { direction }), boxes = [...pos.values()];
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      assert.ok(!(a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y), `${direction}: boxes overlap`);
    }
    const r = pos.get('r'), kids = t.children.get('r').map(k => pos.get(k));
    const key = direction === 'right' ? 'y' : 'x', span = direction === 'right' ? 'h' : 'w';
    const mid = (kids[0][key] + kids[kids.length - 1][key] + kids[kids.length - 1][span]) / 2;
    assert.ok(Math.abs(r[key] + r[span] / 2 - mid) < 1, 'parent centred');
    assert.ok(direction === 'right' ? kids.every(k => k.x > r.x + r.w) : kids.every(k => k.y > r.y + r.h), 'children after the parent');
  }
});

test('reading order: rows first, then left to right', () => {
  const a = N('a', 500, 10), b = N('b', 10, 30), c = N('c', 10, 200);
  assert.deepEqual([c, a, b].sort(readingOrder).map(n => n.id), ['b', 'a', 'c']);
});

import { radialLayout, flowLayout } from '../../app/js/layout/tree.js';
const boxSize = () => ({ w: 100, h: 40 });
const overlap = pos => { const a = [...pos.values()]; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) { const p = a[i], q = a[j]; if (p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h) return true; } return false; };

test('radial layout: root in the middle of its ideas, nothing overlaps, starts at 0,0', () => {
  const tree = { roots: ['r'], children: new Map([['r', ['a', 'b', 'c', 'd']], ['a', ['a1', 'a2']]]), parent: new Map() };
  const pos = radialLayout(tree, boxSize);
  assert.equal(pos.size, 7);
  assert.equal(overlap(pos), false);
  const xs = [...pos.values()].map(p => p.x), ys = [...pos.values()].map(p => p.y);
  assert.equal(Math.min(...xs), 0); assert.equal(Math.min(...ys), 0);
  const r = pos.get('r'), cx = r.x + 50, others = ['a', 'b', 'c', 'd'].map(id => pos.get(id).x + 50);
  assert.ok(Math.min(...others) < cx && Math.max(...others) > cx, 'children on both sides of the root');
});

test('flow layout: follows the lines, keeps loops, reports the line that closes a loop', () => {
  const nodes = ['a', 'b', 'c', 'd'].map((id, i) => ({ id, type: 'note', x: i * 10, y: 0 }));
  const edges = [{ id: 'e1', from: 'a', to: 'b' }, { id: 'e2', from: 'b', to: 'c' }, { id: 'e3', from: 'c', to: 'a' }, { id: 'e4', from: 'b', to: 'd' }];
  const { pos, back } = flowLayout(nodes, edges, boxSize, { direction: 'right' });
  assert.equal(pos.size, 4);
  assert.deepEqual([...back], ['e3']);
  assert.ok(pos.get('a').x < pos.get('b').x && pos.get('b').x < pos.get('c').x, 'a → b → c left to right');
  assert.equal(pos.get('c').x, pos.get('d').x, 'c and d are both one step after b');
  assert.equal(overlap(pos), false);
  const down = flowLayout(nodes, edges, boxSize, { direction: 'down' }).pos;
  assert.ok(down.get('a').y < down.get('b').y);
});
