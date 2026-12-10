// Migration from today's storage (v1) to v2: every case from the Phase R prompt, plus round trips and saving.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { v1ToV2, v2ToV1, canon, roundTrips } from '../../app/js/store/convert.js';
import { V2Store, memoryAdapter, MigrationError, encodeAsset, decodeAsset } from '../../app/js/store/store.js';
import { toV2, decodeShareCode, detect } from '../../app/js/io/legacy.js';
import { validateDoc } from '../../app/js/model/validate.js';
import * as F from './fixtures.mjs';

const same = (a, b) => assert.equal(canon(a), canon(b));
const clock = () => { let t = 1765360000000; return () => (t += 1000); };

test('round trip: every fixture converts to v2 and back exactly', async () => {
  for (const [name, make] of Object.entries({ empty: F.empty, small: F.small, nested: F.nested, images: F.withImages })) {
    const S = make(), { ok, doc } = await roundTrips(S, { now: 1 });
    assert.ok(ok, name + ' did not round-trip');
    assert.ok(doc.workspace && doc.workspace.schemaVersion === 2, name);
  }
});

test('v2 shape: nodes, edges, boards, spaces, unsorted, tags, style, content', async () => {
  const doc = await v1ToV2(F.small(), { now: 5 });
  const n1 = doc.nodes.find(n => n.id === 'n1');
  assert.deepEqual(n1.content, { heading: 'Heading', sub: 'Sub', text: 'Welcome #idea\nline 2' });
  assert.deepEqual(n1.style, { color: 'yellow', textColor: '#2563c9', font: 'serif', textSize: 20, align: 'center', opacity: 0.8, z: 1 });
  assert.deepEqual(n1.tags, ['idea']);
  assert.equal(n1.boardId, 'home'); assert.equal(n1.createdAt, 1700000000000); assert.equal(n1.updatedAt, 5);
  assert.equal(doc.nodes.find(n => n.id === 'x1').type, 'text');                       // shape kind:text -> its own type
  assert.equal(doc.nodes.find(n => n.id === 'g1').content.role, 'group');
  assert.equal(doc.nodes.find(n => n.id === 'f1').content.role, 'slide');
  assert.equal(doc.nodes.find(n => n.id === 'tr').deletedAt, 1700000009999);           // trash -> soft delete
  assert.deepEqual(doc.nodes.find(n => n.id === 'd1').ext, { size: 3 });                // unknown field kept, not lost
  const b1 = doc.boards.find(b => b.id === 'b1');
  assert.deepEqual([b1.title, b1.icon, b1.parentId, b1.spaceId, b1.background.pat], ['Ideas', '💡', 'home', 'home', 'grid']);
  assert.ok(doc.boards.find(b => b.id === 'unsorted' && b.root));
  assert.deepEqual(doc.spaces.map(s => s.name), ['Space 1', 'Work']);
  const k2 = doc.edges.find(e => e.id === 'k2');
  assert.deepEqual([k2.boardId, k2.style.head, k2.style.dash, k2.ext.futureField], ['b1', 'none', true, 'kept']);
});

test('empty database: nothing to migrate, a new user starts on v2', async () => {
  const st = new V2Store(memoryAdapter(), { now: clock() });
  assert.equal(await st.isV2(), false);
  assert.equal(await st.load(), null);
  await st.initEmpty();
  assert.equal(await st.isV2(), true);
  const seed = F.empty(); seed.cards.n = { id: 'n', type: 'note', board: 'home', x: 1, y: 1, w: 2, z: 1, created: 1, text: 'hi' };
  await st.save(seed);
  same(await new V2Store(st.a).load(), seed);
});

test('small boards migrate, read back the same, and keep a backup', async () => {
  const a = memoryAdapter(), st = new V2Store(a, { now: clock() }), S = F.small();
  const { backupKey } = await st.migrate(S, { source: 'saveme', settings: { theme: 'dark' } });
  assert.equal(await st.isV2(), true);
  same(await new V2Store(a).load(), S);
  same(await st.backupState(backupKey), S);
  const meta = await st.meta();
  assert.equal(meta.migrationState, 'done'); assert.equal(meta.oldDataRemoved, false);
  assert.ok(meta.oldDataKeepUntil - meta.migratedAt === 14 * 864e5);
  assert.equal((await a.getAll('settings'))[0].value.theme, 'dark');
});

test('nested boards (5 deep) keep their tree and spaces', async () => {
  const st = new V2Store(memoryAdapter(), { now: clock() }), S = F.nested(5);
  await st.migrate(S);
  same(await st.load(), S);
  const boards = await st.a.getAll('boards');
  assert.equal(boards.find(b => b.id === 'b5').parentId, 'b4');
  assert.equal(boards.find(b => b.id === 'b5').spaceId, 'home');
});

test('boards with images: pictures become blobs, stored once, exact bytes back', async () => {
  const a = memoryAdapter(), st = new V2Store(a, { now: clock() }), S = F.withImages();
  await st.migrate(S);
  const assets = await a.getAll('assets');
  assert.equal(assets.length, 2);                                 // PNG used 3 times + SVG once
  const png = assets.find(x => !x.raw), svg = assets.find(x => x.raw);
  assert.ok(png.blob instanceof Blob && png.blob.type === 'image/png' && png.size < F.PNG_DATA.length);
  assert.ok(svg);                                                 // not base64: kept as its exact text
  const nodes = await a.getAll('nodes');
  assert.match(nodes.find(n => n.id === 'i1').content.image, /^asset:[0-9a-f]{64}$/);
  assert.equal(nodes.find(n => n.id === 'i4').content.image, 'https://example.com/pic.jpg');
  same(await new V2Store(a).load(), S);
  const enc = await encodeAsset({ hash: 'h', mime: 'image/png', data: F.PNG_DATA });
  assert.equal((await decodeAsset(enc)).data, F.PNG_DATA);
});

test('a very large board (5,000 cards, 4,999 lines) migrates in reasonable time', async () => {
  const st = new V2Store(memoryAdapter(), { now: clock() }), S = F.large(5000);
  const t0 = performance.now();
  await st.migrate(S);
  const ms = performance.now() - t0;
  same(await st.load(), S);
  assert.ok(ms < 15000, `took ${Math.round(ms)} ms`);
  console.log(`    large board migration: ${Math.round(ms)} ms`);
});

test('interrupted migration (crash half-way): nothing switches over, old data untouched, a re-run succeeds', async () => {
  const a = memoryAdapter(), S = F.small(), before = canon(S);
  const crashing = new V2Store(a, { now: clock(), failAfter: 12 });
  await assert.rejects(crashing.migrate(S), MigrationError);
  assert.equal(await crashing.isV2(), false);
  assert.equal((await a.getAll('nodes')).length, 0);              // no half-written boards
  assert.equal((await a.getAll('backups')).length, 1);            // the backup made before the crash is still there
  assert.equal(canon(S), before);                                 // the v1 state was not modified
  const again = new V2Store(a, { now: clock() });
  await again.migrate(S);
  same(await again.load(), S);
});

test('a conversion that would lose something is refused', async () => {
  const S = F.small(); S.cards.n1.weird = () => 1;              // a function cannot be stored: round trip fails
  await assert.rejects(new V2Store(memoryAdapter()).migrate(S), MigrationError);
});

test('restoring from the automatic backup gives back the state from before the upgrade', async () => {
  const a = memoryAdapter(), st = new V2Store(a, { now: clock() }), S = F.small();
  const { backupKey } = await st.migrate(S);
  const later = structuredClone(S); later.cards.n1.text = 'changed after upgrade'; delete later.cards.l1;
  await st.save(later);
  same(await new V2Store(a).load(), later);
  const kept = await st.keepCopy(later, 'before-restore');
  const restored = await st.backupState(backupKey);
  same(restored, S);
  await st.save(restored);
  same(await new V2Store(a).load(), S);
  same(await st.backupState(kept), later);
  assert.equal((await st.backups()).length, 2);
});

test('saving writes only what changed', async () => {
  const a = memoryAdapter(), st = new V2Store(a, { now: clock() }), S = F.large(500);
  await st.migrate(S);
  assert.equal(await st.save(S), 0);                              // nothing changed: nothing written
  S.cards.c10.text = 'edited';
  assert.equal(await st.save(S), 1);                              // one card
  delete S.cards.c11; delete S.conns.k11; delete S.conns.k12;
  assert.equal(await st.save(S), 3);                              // one card and two lines removed
  same(await new V2Store(a).load(), S);
  const n = (await a.getAll('nodes')).find(x => x.id === 'c10');
  assert.ok(n.updatedAt > n.createdAt);
});

test('importing an old full export (backup file) still works', async () => {
  const S = F.small(), file = JSON.parse(JSON.stringify(S));
  assert.equal(detect(file), 'backup-v1');
  const { doc } = await toV2(file, { now: 1 });
  same(v2ToV1(doc), file);
});

test('importing an old share link (#share=…) still works', async () => {
  const S = F.small();
  const payload = { v: 1, title: 'Shared', root: 'b1', cards: Object.values(S.cards).filter(c => c.board === 'b1'), conns: [S.conns.k2] };
  const packed = new Uint8Array(await new Response(new Blob([new TextEncoder().encode(JSON.stringify(payload))]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
  const code = Buffer.from(packed).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const d = await decodeShareCode(code);
  assert.equal(detect(d), 'share-v1');
  const { doc, root, title } = await toV2(d, { now: 1 });
  const clean = validateDoc(doc);
  assert.equal(root, 'b1'); assert.equal(title, 'Shared');
  assert.equal(clean.nodes.length, payload.cards.length);
  assert.equal(clean.edges.length, 1);
});

test('importing an old board file (Phase 1, version 1) still works', async () => {
  const S = F.small();
  const file = { format: 'ideaspace-board', version: 1, root: 'b1', title: 'Ideas', cards: Object.values(S.cards).filter(c => c.board === 'b1'), conns: [S.conns.k2], view: { bg: { b1: { pat: 'grid' } } } };
  assert.equal(detect(file), 'board-v1');
  const { doc } = await toV2(file, { now: 1 });
  assert.equal(validateDoc(doc).nodes.length, file.cards.length);
});
