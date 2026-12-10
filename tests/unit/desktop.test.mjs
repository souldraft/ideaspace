// The Windows app's tool storage (tools.json through the desktop server): all-or-nothing writes, card fingerprints,
// and moving slides off boards with boards.json as the board storage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { desktopAdapter, DesktopTools, stamp } from '../../app/js/store/desktop.js';

const outline = (id, text) => ({ id, title: 'T', spaceId: null, tags: [], items: [{ id: 'a', text, depth: 0 }] });
function boards() {
  return { cards: {
    b1: { id: 'b1', type: 'board', title: 'Talk', created: 1 },
    sl1: { id: 'sl1', type: 'frame', board: 'b1', x: 0, y: 0, w: 960, h: 540, created: 1, title: 'Opening', notes: 'Say hello', order: 1 },
    n1: { id: 'n1', type: 'note', board: 'b1', x: 100, y: 100, w: 300, created: 1, text: 'Hello audience' },
    n2: { id: 'n2', type: 'note', board: 'b1', x: 3000, y: 3000, w: 300, created: 1, text: 'Not on a slide' },
  } };
}
function setup({ failPut = false, failBoards = false, initial = null } = {}) {
  const files = { tools: initial, boards: boards(), copies: [] };
  const put = async next => { if (failPut) throw new Error('server down'); files.tools = structuredClone(next); };
  const st = new DesktopTools(desktopAdapter(initial, put), {
    state: () => files.boards, loadBoards: async () => structuredClone(files.boards),
    saveBoards: async s => { if (failBoards) throw new Error('disk full'); files.boards = s; }, keepCopy: async why => files.copies.push(why),
  });
  return { st, files };
}

test('tool documents are saved to tools.json whole, validated, with rev + 1', async () => {
  const { st, files } = setup();
  const a = await st.putToolDoc('outlines', outline('o1', 'First'));
  assert.equal(a.rev, 1);
  const b = await st.putToolDoc('outlines', { ...a, items: [{ id: 'a', text: 'Second', depth: 0 }] });
  assert.equal(b.rev, 2);
  assert.equal(files.tools.outlines.length, 1);
  assert.equal(files.tools.outlines[0].items[0].text, 'Second');
  assert.equal(await st.putToolDoc('outlines', { title: 'no id' }), null, 'invalid documents are refused');
  assert.equal(files.tools.outlines.length, 1);
  await st.putLink({ id: 'l1', from: { tool: 'outline', doc: 'o1', part: 'a' }, to: { tool: 'slides', doc: 'd1', part: 'i1' }, mode: 'send', at: 1 });
  assert.equal((await st.links()).length, 1);
  await st.deleteLink('l1');
  assert.equal(files.tools.links.length, 0);
});
test('a failed save changes nothing (memory changes only after the server said ok)', async () => {
  const { st } = setup({ failPut: true, initial: { outlines: [{ ...outline('o1', 'Kept'), rev: 1, createdAt: 1, updatedAt: 1 }] } });
  await assert.rejects(st.putToolDoc('outlines', outline('o2', 'Lost')));
  const all = await st.toolDocs('outlines');
  assert.deepEqual(all.map(o => o.id), ['o1']);
});
test('refuses stores that tools.json does not keep (boards, history)', async () => {
  const { st } = setup();
  await assert.rejects(st.a.write([{ store: 'nodes', put: { id: 'x' } }]));
});
test('board cards: their fingerprint stays the same until their content changes', async () => {
  const { st, files } = setup();
  const n1 = (await st.nodes()).find(n => n.id === 'n1');
  st.cache = null;
  const again = (await st.nodes()).find(n => n.id === 'n1');
  assert.equal(n1.updatedAt, again.updatedAt);
  assert.equal(n1.updatedAt, stamp({ ...again }));
  files.boards = structuredClone(files.boards); files.boards.cards.n1.text = 'Changed';
  const changed = (await st.nodes()).find(n => n.id === 'n1');
  assert.notEqual(changed.updatedAt, n1.updatedAt);
});
test('slides on boards move to a deck: copies first, the frame becomes a group, other cards untouched', async () => {
  const { st, files } = setup();
  const before = structuredClone(files.boards);
  const r = await st.migrateToV3();
  assert.equal(r.report.length, 1);
  assert.deepEqual(files.copies, ['pre-v3']);
  const decks = await st.toolDocs('decks');
  assert.equal(decks.length, 1);
  assert.equal(decks[0].slides[0].title, 'Opening');
  assert.equal(decks[0].slides[0].notes, 'Say hello');
  assert.deepEqual(decks[0].slides[0].items.map(i => i.ref.part), ['n1']);
  assert.equal(files.boards.cards.sl1.kind, 'group');
  assert.equal(files.boards.cards.sl1.notes, undefined);
  for (const id of ['b1', 'n1', 'n2']) assert.deepEqual(files.boards.cards[id], before.cards[id]);
  assert.equal((await st.meta()).schemaVersion, 3);
  // the slide's copy of the card is "up to date": its srcRev is the card's fingerprint
  const n1 = (await st.nodes()).find(n => n.id === 'n1');
  assert.equal(decks[0].slides[0].items[0].ref.srcRev, n1.updatedAt);
  assert.deepEqual((await st.migrateToV3()).report, [], 'nothing to move the second time');
});
test('if the boards cannot be saved, the decks and links are taken out again', async () => {
  const { st, files } = setup({ failBoards: true });
  await assert.rejects(st.migrateToV3(), /stay on their boards/);
  assert.equal((await st.toolDocs('decks')).length, 0);
  assert.equal((await st.links()).length, 0);
  assert.equal(files.boards.cards.sl1.kind, undefined);
  assert.notEqual((await st.meta()).schemaVersion, 3);
});
test('no boards yet: marked v3 without moving anything', async () => {
  const { st, files } = setup(); files.boards = null;
  const r = await st.migrateToV3();
  assert.deepEqual(r.report, []);
  assert.equal((await st.meta()).schemaVersion, 3);
  assert.deepEqual(files.copies, []);
});
