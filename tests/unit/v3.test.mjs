// Step 2.2: v2 -> v3, slides on boards move to Slides decks; the board keeps a group in each slide's place.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slidesToDecks, deckSizeFor, snapshotOf } from '../../app/js/store/v3.js';
import { V2Store, memoryAdapter, MigrationError } from '../../app/js/store/store.js';
import { v1ToV2, canon } from '../../app/js/store/convert.js';
import { refStatus, validateDeck } from '../../app/js/model/tools.js';
import * as F from './fixtures.mjs';

const twoSlides = () => { const S = F.small();
  Object.assign(S.cards, {
    f2: { id: 'f2', type: 'frame', board: 'b1', x: 1200, y: 0, w: 960, h: 540, z: 0, created: 1, order: 2, title: 'Second', notes: 'Say this', fx: 'fade' },
    n9: { id: 'n9', type: 'note', board: 'b1', x: 1300, y: 100, w: 240, z: 3, created: 1, text: 'On slide two', color: 'yellow' },
    f3: { id: 'f3', type: 'frame', board: 'b1', x: 0, y: 2000, w: 800, h: 600, z: 0, created: 1, trashed: 5, title: 'Trashed slide' },
    fh: { id: 'fh', type: 'frame', board: 'home', x: 0, y: 900, w: 842, h: 595, z: 0, created: 1, order: 1 },
  });
  return S; };

test('one deck per board with slides, in slide order; trashed slides stay where they are', async () => {
  const doc = await v1ToV2(twoSlides(), { now: 10 });
  const r = slidesToDecks(doc, { now: 99 });
  assert.deepEqual(r.report.map(x => [x.boardId, x.slides]).sort(), [['b1', 2], ['home', 1]]);
  const d = r.decks.find(x => x.id === 'deck-b1');
  assert.equal(d.title, 'Ideas — slides'); assert.equal(d.size, '16:9');
  assert.deepEqual(d.slides.map(s => s.id), ['f1', 'f2']);
  assert.equal(r.decks.find(x => x.id === 'deck-home').slides[0].title, 'Slide 1', 'an untitled slide is named by its place');
  assert.equal(r.decks.find(x => x.id === 'deck-home').size, 'A4');
  assert.equal(r.doc.nodes.find(n => n.id === 'f3').content.role, 'slide', 'a slide in the Trash is left alone');
  assert.deepEqual(validateDeck(d), d);
});

test('cards inside a slide become items that refer to the card, with a snapshot and its rev', async () => {
  const doc = await v1ToV2(twoSlides(), { now: 10 });
  const r = slidesToDecks(doc, { now: 99 });
  const s1 = r.decks.find(x => x.id === 'deck-b1').slides[0];
  assert.deepEqual(s1.items.map(i => i.ref.part).sort(), ['d1', 's1', 'x1']);
  const it = s1.items.find(i => i.ref.part === 's1'), src = doc.nodes.find(n => n.id === 's1');
  assert.deepEqual(it.ref, { tool: 'board', doc: 'b1', part: 's1', snapshot: snapshotOf(src), srcRev: 10, takenAt: 99 });
  assert.deepEqual([it.x, it.y, it.w, it.h], [0, 0, 200, 130]);
  const s2 = r.decks.find(x => x.id === 'deck-b1').slides[1];
  assert.deepEqual(s2.items.map(i => [i.ref.part, i.x, i.y]), [['n9', 100, 100]], 'positions are relative to the slide');
  assert.equal(s2.notes, 'Say this'); assert.equal(s2.transition, 'fade');
  assert.equal(r.links.length, 4); assert.ok(r.links.every(l => l.mode === 'send' && l.from.tool === 'board' && l.to.tool === 'slides'));
});

test('a slide on a frame of another size is scaled to the deck canvas', async () => {
  const S = F.empty(); S.cards = { b: { id: 'b', type: 'board', board: 'home', x: 0, y: 0, w: 180, created: 1, title: 'B' },
    f: { id: 'f', type: 'frame', board: 'b', x: 100, y: 100, w: 480, h: 270, created: 1, order: 1, title: 'Half' },
    n: { id: 'n', type: 'note', board: 'b', x: 148, y: 127, w: 96, h: 54, created: 1, text: 'x' } };
  const r = slidesToDecks(await v1ToV2(S, { now: 1 }), { now: 2 });
  const it = r.decks[0].slides[0].items[0];
  assert.deepEqual([it.x, it.y, it.w, it.h], [96, 54, 192, 108]);
  assert.equal(deckSizeFor(800, 600), '4:3'); assert.equal(deckSizeFor(700, 690), '1:1'); assert.equal(deckSizeFor(1920, 1080), '16:9');
});

test('the frame stays on the board as a group with the slide title; nothing else on the board changes', async () => {
  const doc = await v1ToV2(twoSlides(), { now: 10 });
  const r = slidesToDecks(doc, { now: 99 });
  const g = r.doc.nodes.find(n => n.id === 'f2');
  assert.deepEqual(g.content, { title: 'Second', role: 'group' });
  assert.deepEqual([g.x, g.y, g.w, g.h], [1200, 0, 960, 540]);
  const others = n => n.filter(x => !['f1', 'f2', 'fh'].includes(x.id));
  assert.equal(canon(others(r.doc.nodes)), canon(others(doc.nodes)));
  assert.equal(canon(r.doc.edges), canon(doc.edges)); assert.equal(canon(r.doc.boards), canon(doc.boards));
  assert.equal(doc.nodes.find(n => n.id === 'f2').content.role, 'slide', 'the input is not changed');
});

test('running it again changes nothing (no slides left)', async () => {
  const r1 = slidesToDecks(await v1ToV2(twoSlides(), { now: 10 }), { now: 99 });
  const r2 = slidesToDecks(r1.doc, { now: 200 });
  assert.equal(r2.decks.length, 0); assert.equal(r2.doc.decks.length, 2); assert.equal(canon(r2.doc), canon(r1.doc));
});

test('after the move, editing the card on the board shows "source changed"; the deck keeps its copy', async () => {
  const r = slidesToDecks(await v1ToV2(twoSlides(), { now: 10 }), { now: 99 });
  const d = r.decks.find(x => x.id === 'deck-b1'), it = d.slides[1].items[0];
  const card = r.doc.nodes.find(n => n.id === 'n9');
  assert.equal(refStatus(it, { rev: card.updatedAt }, d), 'up-to-date');
  assert.equal(refStatus(it, { rev: card.updatedAt + 1 }, d), 'changed');
  assert.equal(refStatus(it, null, d), 'missing');
  assert.equal(it.ref.snapshot.content.text, 'On slide two');
});

test('store: backup first, one write, schemaVersion 3, operation log restarts; the board reads back with groups', async () => {
  let t = 1000; const st = new V2Store(memoryAdapter(), { now: () => ++t });
  await st.migrate(twoSlides());
  await st.logRows({ txId: 'x', ts: 1, actor: 'a', label: '', origin: 'edit', ops: [{ op: 'updateNode', store: 'nodes', id: 'f1', data: {}, prev: {} }] }).then(rows => st.a.write(rows));
  const r = await st.migrateToV3();
  assert.match(r.backupKey, /^pre-v3-/);
  const meta = await st.meta(); assert.equal(meta.schemaVersion, 3); assert.equal(meta.migrationState, 'v3-done');
  const back = JSON.parse((await st.a.getAll('backups')).find(b => b.key === r.backupKey).json);
  assert.ok(back.cards.f2 && back.cards.f2.kind === undefined && back.cards.f2.title === 'Second', 'the backup is the boards before the move, in the form Restore reads');
  assert.equal((await st.a.getAll('ops')).length, 0);
  assert.equal((await st.toolDocs('decks')).length, 2); assert.equal((await st.links()).length, 4);
  assert.equal((await st.backlinks('board', 'b1', 'n9')).length, 1);
  const S = await st.load();
  assert.equal(S.cards.f1.kind, 'group'); assert.equal(S.cards.f2.kind, 'group'); assert.equal(S.cards.f2.title, 'Second');
  assert.equal(S.cards.f2.notes, undefined); assert.equal(S.cards.n9.text, 'On slide two');
  assert.deepEqual(Object.keys(S.cards).sort(), Object.keys(twoSlides().cards).sort(), 'every card is still there');
  assert.equal((await st.isV2()), true, 'the app still opens the storage');
  assert.deepEqual(await st.migrateToV3(), { already: true, report: [] });
});

test('store: an interrupted upgrade changes nothing', async () => {
  const st = new V2Store(memoryAdapter(), { now: () => 5 });
  await st.migrate(twoSlides());
  const before = canon(await st.readDoc());
  st.failAfter = 2;
  await assert.rejects(() => st.migrateToV3(), e => e instanceof MigrationError && /interrupted/.test(e.message));
  st.failAfter = undefined;
  const after = await st.readDoc();
  assert.equal(canon(after), before); assert.equal((await st.meta()).schemaVersion, 2);
  assert.equal((await st.migrateToV3()).report.length, 2, 'it can run again later');
});

test('store: refuses to run before the v2 upgrade', async () => {
  const st = new V2Store(memoryAdapter());
  await st.a.write([{ store: 'nodes', put: { id: 'x', type: 'note', boardId: 'home', content: {}, style: {} } }]); // records, but no v2 upgrade recorded
  await assert.rejects(() => st.migrateToV3(), MigrationError);
});

test('a board with no slides: the upgrade only sets the version', async () => {
  const st = new V2Store(memoryAdapter(), { now: () => 5 }); const S = F.small(); delete S.cards.f1;
  await st.migrate(S); const before = canon((await st.readDoc()).nodes);
  const r = await st.migrateToV3();
  assert.deepEqual(r.report, []); assert.equal(canon((await st.readDoc()).nodes), before); assert.equal((await st.meta()).schemaVersion, 3);
});

test('store.migrateToV3 runs again only when slides came back onto a board, and moves just those', async () => {
  const { V2Store, memoryAdapter } = await import('../../app/js/store/store.js');
  const st = new V2Store(memoryAdapter());
  await st.migrate({ cards: { f1: { id: 'f1', type: 'frame', board: 'home', x: 0, y: 0, w: 960, h: 540, title: 'One' }, n1: { id: 'n1', type: 'note', board: 'home', x: 100, y: 100, w: 200, text: 'a' } }, conns: {}, spaces: [{ id: 'home', name: 'S' }] });
  const a = await st.migrateToV3(); assert.equal(a.report.length, 1);
  assert.deepEqual(await st.migrateToV3(), { already: true, report: [] });
  const S2 = await st.load(); S2.cards.f2 = { id: 'f2', type: 'frame', board: 'home', x: 2000, y: 0, w: 960, h: 540, title: 'Two' }; await st.save(S2);
  const b = await st.migrateToV3(); assert.equal(b.report.length, 1); assert.equal(b.report[0].slides, 1); assert.match(b.backupKey, /^pre-slides-move-/);
  const decks = await st.toolDocs('decks'); assert.equal(decks.length, 2);
  assert.ok((await st.nodes()).every(n => n.type !== 'frame' || n.content.role === 'group'));
});
test('store.migrateToV3 on a new, empty storage has nothing to move', async () => {
  const { V2Store, memoryAdapter } = await import('../../app/js/store/store.js');
  const r = await new V2Store(memoryAdapter()).migrateToV3(); assert.equal(r.already, true); assert.equal(r.fresh, true);
});
