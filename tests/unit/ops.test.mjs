// Operations: diff, invert, apply, transactions, undo/redo, other tabs, the log and "as it was at".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canon } from '../../app/js/store/convert.js';
import { indexDoc, diff, invert, invertOps, apply, copyIndex, describe, History, makeTx } from '../../app/js/ops/ops.js';
import { Engine } from '../../app/js/ops/engine.js';
import { V2Store, memoryAdapter } from '../../app/js/store/store.js';
import { v1ToV2 } from '../../app/js/store/convert.js';
import * as F from './fixtures.mjs';

const same = (a, b) => assert.equal(canon(a), canon(b));
const clock = () => { let t = 1765360000000; return () => (t += 1000); };
const idxOf = async S => indexDoc(await v1ToV2(S, { now: 1 }));
const ops = (list, name) => list.filter(o => o.op === name);

test('each kind of change becomes the right named operation', async () => {
  const A = F.small(), B = structuredClone(A);
  B.cards.n1.x = 999;                                  // move
  B.cards.n1.text = 'changed';                         // + content change -> updateNode (not just a move)
  B.cards.x1.x = 5; B.cards.x1.y = 6;                  // only position -> moveNode
  B.cards.f1.order = 7;                                // reorderNode
  B.cards.l1.trashed = 123;                            // deleteNode (soft: to the trash)
  delete B.cards.tr.trashed;                           // restoreNode
  delete B.cards.d1;                                   // gone for good -> deleteNode with data null
  B.cards.new1 = { id: 'new1', type: 'note', board: 'home', x: 1, y: 1, w: 200, z: 9, created: 5, text: 'new' };
  B.conns.k1.label = 'renamed'; delete B.conns.k2;
  B.spaces[1].name = 'Work 2';
  const d = diff(await idxOf(A), await idxOf(B));
  const by = id => d.filter(o => o.id === id).map(o => o.op);
  assert.deepEqual(by('n1'), ['updateNode']);
  assert.deepEqual(by('x1'), ['moveNode']);
  assert.deepEqual(by('f1'), ['reorderNode']);
  assert.deepEqual(by('l1'), ['deleteNode']);
  assert.deepEqual(by('tr'), ['restoreNode']);
  assert.deepEqual(by('d1'), ['deleteNode']); assert.equal(d.find(o => o.id === 'd1').data, null);
  assert.deepEqual(by('new1'), ['createNode']);
  assert.deepEqual(by('k1'), ['updateEdge']); assert.deepEqual(by('k2'), ['deleteEdge']);
  assert.deepEqual(by('sp2').sort(), ['updateBoard', 'updateSpace']); // a space and its top board share the name
  const n1 = d.find(o => o.id === 'n1');
  assert.deepEqual(n1.data.set, { x: 999, content: { heading: 'Heading', sub: 'Sub', text: 'changed' }, tags: [] }); // the #idea tag went with the text
  assert.equal(n1.prev.set.x, 70);
  assert.ok(!d.some(o => o.data && o.data.set && 'updatedAt' in o.data.set), 'updatedAt is not an edit');
});

test('nothing changed: no operations', async () => {
  assert.equal(diff(await idxOf(F.small()), await idxOf(F.small())).length, 0);
});

test('apply(diff) turns A into B, and applying the inverse turns it back (every fixture)', async () => {
  for (const make of [F.small, F.nested, F.withImages]) {
    const A = make(), B = structuredClone(A);
    const ids = Object.keys(B.cards);
    B.cards[ids[0]].x = 4242; delete B.cards[ids[1]]; B.cards.zz = { id: 'zz', type: 'note', board: 'home', x: 0, y: 0, w: 10, z: 1, created: 1, text: 'z' };
    B.cards[ids[2]].fresh = 'unknown field';
    const a = await idxOf(A), b = await idxOf(B), d = diff(a, b);
    const fwd = apply(copyIndex(a), d), back = apply(copyIndex(fwd), invertOps(d));
    assert.equal(diff(fwd, b).length, 0);
    assert.equal(diff(back, a).length, 0);
  }
});

test('invert of invert is the original operation', async () => {
  const A = F.small(), B = structuredClone(A); B.cards.n1.text = 'x'; delete B.cards.s1; B.cards.q = { id: 'q', type: 'note', board: 'home', x: 0, y: 0, w: 1, z: 1, created: 1 };
  for (const o of diff(await idxOf(A), await idxOf(B))) if (o.op !== 'putAsset') assert.equal(canon(invert(invert(o))), canon(o));
});

test('History keeps transactions, not copies; new edits clear redo; limit is kept', () => {
  const h = new History(3), t = n => makeTx([{ op: 'updateNode', store: 'nodes', id: 'a', data: { set: { x: n }, unset: [] }, prev: { set: { x: n - 1 }, unset: [] } }]);
  [1, 2, 3, 4].forEach(n => h.push(t(n)));
  assert.equal(h.undoStack.length, 3);
  assert.equal(h.undo()[0].data.set.x, 3);              // inverse of the last step
  assert.ok(h.canRedo);
  h.push(t(9)); assert.ok(!h.canRedo);
  assert.equal(describe(t(1).ops), 'Changed 1 card');
});

test('engine: edit -> undo -> redo gives exactly the states before and after', async () => {
  const e = new Engine({ now: clock() }), S0 = F.small();
  await e.init(S0);
  const S1 = structuredClone(S0); S1.cards.n1.text = 'step 1'; S1.cards.new = { id: 'new', type: 'note', board: 'home', x: 1, y: 2, w: 3, z: 4, created: 5, text: 'n' };
  const r1 = await e.record(S1); assert.ok(r1.tx && r1.tx.origin === 'edit');
  const S2 = structuredClone(S1); delete S2.cards.l1; delete S2.conns.k1;
  await e.record(S2);
  const u1 = e.undo(); same(u1, S1); await e.record(u1, { origin: 'undo' });
  const u2 = e.undo(); same(u2, S0); await e.record(u2, { origin: 'undo' });
  assert.equal(e.undo(), null);
  const r = e.redo(); same(r, S1); await e.record(r, { origin: 'redo' });
  same(e.redo(), S2);
});

test('engine: undo brings back a deleted picture', async () => {
  const e = new Engine({ now: clock() }), S0 = F.withImages();
  await e.init(S0);
  const S1 = structuredClone(S0); delete S1.cards.i1; delete S1.cards.i2; delete S1.cards.l1; // every use of the PNG
  await e.record(S1);
  same(e.undo(), S0);
});

test('engine: changes from another tab apply without becoming an undo step there', async () => {
  const a = new Engine({ now: clock(), actor: 'tabA' }), b = new Engine({ now: clock(), actor: 'tabB' }), S0 = F.small();
  await a.init(S0); await b.init(S0);
  const S1 = structuredClone(S0); S1.cards.n1.text = 'from tab A'; S1.cards.x1.x = 77;
  const { tx } = await a.record(S1);
  const inB = b.applyRemote(structuredClone(tx));
  same(inB, S1);
  assert.ok(!b.canUndo);
  assert.equal((await b.record(inB)).tx, null);            // tab B does not record it again
});

test('store: transactions are logged with the save, read back in order, pruned after 30 days', async () => {
  const now = clock(), st = new V2Store(memoryAdapter(), { now }), e = new Engine({ now });
  const S0 = F.small(); await st.migrate(S0); await e.init(S0);
  const S1 = structuredClone(S0); S1.cards.n1.text = 'logged';
  const r = await e.record(S1); assert.equal(await st.save(S1, r), 1);
  const S2 = structuredClone(S1); S2.cards.x1.y = 1;
  await st.save(S2, await e.record(S2));
  same(await new V2Store(st.a).load(), S2);
  const txs = await st.txs();
  assert.deepEqual(txs.map(t => t.ops.map(o => o.op)), [['updateNode'], ['moveNode']]);
  assert.equal((await st.a.getAll('ops'))[0].boardId, null);  // updates don't carry the board (only moves between boards do)
  assert.equal(await st.pruneOps(txs[1].ts), 1);
  assert.equal((await st.txs()).length, 1);
});

test('store: pictures stay while the log may need them, and are removed when nothing refers to them', async () => {
  const now = clock(), st = new V2Store(memoryAdapter(), { now }), e = new Engine({ now });
  const S0 = F.withImages(); await st.migrate(S0); await e.init(S0);
  const S1 = structuredClone(S0); delete S1.cards.i3;                 // the SVG's only use
  await st.save(S1, await e.record(S1));
  assert.equal((await st.a.getAll('assets')).length, 2);               // kept: the log can undo it
  assert.equal(await st.gcAssets(), 0);
  await st.pruneOps(Infinity);
  assert.equal(await st.gcAssets(), 1);                                // no card and no operation uses it now
  same(await new V2Store(st.a).load(), S1);
});

test('"as it was at": undoing logged transactions after a time gives that state', async () => {
  const now = clock(), st = new V2Store(memoryAdapter(), { now }), e = new Engine({ now });
  const S0 = F.small(); await st.migrate(S0); await e.init(S0);
  const states = [S0];
  for (let i = 1; i <= 4; i++) {
    const S = structuredClone(states[i - 1]); S.cards.n1.text = 'v' + i; if (i === 2) delete S.cards.l1; if (i === 3) S.cards['c' + i] = { id: 'c' + i, type: 'note', board: 'home', x: i, y: i, w: 9, z: 1, created: i };
    await st.save(S, await e.record(S)); states.push(S);
  }
  const txs = await st.txs();
  for (let i = 0; i < 4; i++) same(e.stateAt(await st.txs({ since: txs[i].ts })), states[i + 1]);
  same(e.stateAt(txs), S0);
});

test('a 5,000-card board: one edit records one small operation, quickly', async () => {
  const e = new Engine({ now: clock() }), S = F.large(5000);
  await e.init(S);
  S.cards.c42.text = 'edited';
  const t0 = performance.now(), { tx } = await e.record(S), ms = performance.now() - t0;
  assert.equal(tx.ops.length, 1);
  assert.ok(ms < 2000, `took ${Math.round(ms)} ms`);
  console.log(`    record one edit on 5,000 cards: ${Math.round(ms)} ms`);
});
