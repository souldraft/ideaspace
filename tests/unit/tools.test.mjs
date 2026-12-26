// Step 2.1: the five tools' schemas, their storage, file format v3, and "secrets never leave".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateMap, validateOutline, validatePage, validateDeck, validateLink, validateTools, refStatus, TOOL_STORES } from '../../app/js/model/tools.js';
import { stripSecrets, hasSecrets, REDACTED } from '../../app/js/model/secrets.js';
import { parseFile, toFile } from '../../app/js/io/format.js';
import { V2Store, memoryAdapter } from '../../app/js/store/store.js';
import { v1ToV2 } from '../../app/js/store/convert.js';
import * as F from './fixtures.mjs';

const MAP = { id: 'm1', title: 'Flow', spaceId: null, tags: ['plan'], rev: 3, kind: 'flow', direction: 'down',
  nodes: { a: { text: 'Start' }, b: { text: 'Decide', note: 'why', color: '#C9A25F' }, c: { text: 'Done', x: 10, y: 20 } },
  edges: [{ id: 'e1', from: 'a', to: 'b' }, { id: 'e2', from: 'b', to: 'c', label: 'yes' }], rootId: 'a' };
const OUTLINE = { id: 'o1', title: 'Week', spaceId: null, tags: [], rev: 0, items: [
  { id: 'i1', text: 'Monday', depth: 0, kind: 'heading' }, { id: 'i2', text: 'Call', depth: 1, kind: 'todo', done: false, due: '2026-12-14' },
  { id: 'i3', text: 'Draft', depth: 1, kind: 'text', tags: ['writing'] }] };
const PAGE = { id: 'p1', title: 'Backup SOP', spaceId: null, tags: [], rev: 1, template: 'sop',
  props: { version: '1.2', owner: 'Ops', reviewDate: '2027-01-31', status: 'approved' },
  blocks: [{ id: 'b1', type: 'h1', text: 'Purpose' }, { id: 'b2', type: 'p', text: 'Keep data safe.' }, { id: 'b3', type: 'todo', items: [{ t: 'Check', d: true }] },
    { id: 'b4', type: 'table', rows: [['Step', 'Who'], ['1', 'Me']] }, { id: 'b5', type: 'embed', ref: { tool: 'map', doc: 'm1' } }, { id: 'b6', type: 'divider' }] };
const DECK = { id: 'd1', title: 'Pitch', spaceId: null, tags: [], rev: 2, size: '16:9', frozen: false, slides: [
  { id: 's1', title: 'Hello', notes: 'Say hi', transition: 'fade', items: [
    { id: 'it1', x: 0, y: 0, w: 400, h: 100, own: { type: 'heading', text: 'Hi' } },
    { id: 'it2', x: 0, y: 120, w: 400, h: 300, ref: { tool: 'outline', doc: 'o1', part: 'i1', snapshot: { kind: 'outline', items: [{ text: 'Monday' }] }, srcRev: 0, takenAt: 5 } }] }] };
const LINK = { id: 'l1', from: { tool: 'outline', doc: 'o1', part: 'i1' }, to: { tool: 'slides', doc: 'd1', part: 'it2' }, mode: 'send', at: 5 };

test('clean documents of every tool pass unchanged', () => {
  assert.deepEqual(validateMap(MAP), MAP);
  assert.deepEqual(validateOutline(OUTLINE), OUTLINE);
  assert.deepEqual(validatePage(PAGE), PAGE);
  assert.deepEqual(validateDeck(DECK), DECK);
  assert.deepEqual(validateLink(LINK), LINK);
});

test('defaults fill in, bad ids and unknown values are refused', () => {
  assert.equal(validateMap({ id: 'bad id!' }), null);
  assert.equal(validateDeck(null), null);
  const m = validateMap({ id: 'm', kind: 'weird', direction: 'up' });
  assert.equal(m.kind, 'mind'); assert.equal(m.direction, 'right'); assert.deepEqual(m.nodes, {}); assert.equal(m.title, '');
  assert.equal(validatePage({ id: 'p', template: 'nope' }).template, 'blank');
  assert.equal(validateDeck({ id: 'd', size: '21:9' }).size, '16:9');
  assert.equal(validateLink({ id: 'l', from: { tool: 'excel', doc: 'x' }, to: { tool: 'slides', doc: 'd' }, mode: 'send' }), null);
  assert.equal(validateLink({ ...LINK, mode: 'sync' }), null, 'tools are never synced');
});

test('map: lines to missing nodes, self-lines and prototype keys are dropped', () => {
  const m = validateMap({ id: 'm', nodes: { a: { text: 'A' }, __proto__: { text: 'x' }, 'b c': { text: 'bad' } },
    edges: [{ id: 'e1', from: 'a', to: 'zz' }, { id: 'e2', from: 'a', to: 'a' }], rootId: 'zz' });
  assert.deepEqual(Object.keys(m.nodes), ['a']); assert.equal(m.edges.length, 0); assert.equal(m.rootId, undefined);
  assert.equal(Object.getPrototypeOf(m.nodes), Object.prototype);
});

test('map toolbar: shapes, connector styles, groups, labels and strokes are checked', () => {
  const m = validateMap({ id: 'm', background: '#1F3B36', nodes: { a: { text: 'A', shape: 'diamond' }, b: { text: 'B', shape: 'star' } },
    edges: [{ id: 'e', from: 'a', to: 'b', style: { curve: 'elbow', width: 3 } }, { id: 'f', from: 'b', to: 'a', style: { curve: 'zigzag', width: 99 } }],
    groups: [{ id: 'g', label: 'Phase 1', members: ['a', 'b', 'gone', 'a'] }, { id: 'h', members: ['gone'] }],
    labels: [{ id: 'l', text: 'Note', x: 10, y: 20, size: 200 }, { id: 'l2', text: 'no place' }],
    ink: [{ id: 'k', x: 0, y: 0, w: 50, h: 40, points: [0, 0, 1000, 1000], width: 4 }, { id: 'k2', x: 0, y: 0, w: 50, h: 40, points: [0, 0, 2000, 5] }, { id: 'k3', x: 0, y: 0, w: 0, h: 4, points: [0, 0, 1, 1] }] });
  assert.equal(m.nodes.a.shape, 'diamond'); assert.equal(m.nodes.b.shape, undefined);
  assert.deepEqual(m.edges.map(e => e.style), [{ curve: 'elbow', width: 3 }, undefined]);
  assert.deepEqual(m.groups, [{ id: 'g', label: 'Phase 1', members: ['a', 'b'] }]);
  assert.deepEqual(m.labels, [{ id: 'l', text: 'Note', x: 10, y: 20 }]);
  assert.deepEqual(m.ink.map(k => k.id), ['k']); assert.equal(m.background, '#1F3B36');
  assert.equal(validateMap({ id: 'n', groups: [], labels: [], ink: [] }).groups, undefined, 'empty lists are not stored');
});

test('outline: heading levels 2 and 3 and numbered lines are kept (#125); anything else is dropped, and old lines gain nothing', () => {
  const o = validateOutline({ id: 'o9', title: '', items: [{ id: 'a', text: 'A', depth: 0, kind: 'heading', level: 2 }, { id: 'b', text: 'B', depth: 0, kind: 'heading', level: 9 }, { id: 'c', text: 'C', depth: 0, kind: 'text', num: true },
    { id: 'd', text: 'D', depth: 0, kind: 'todo', num: true, level: 2 }, { id: 'e', text: 'E', depth: 0, kind: 'text', num: 'yes' }] });
  assert.deepEqual(o.items.map(({ level, num }) => [level, num]), [[2, undefined], [undefined, undefined], [undefined, true], [undefined, undefined], [undefined, undefined]]);
  assert.deepEqual(Object.keys(o.items[4]), ['id', 'text', 'depth', 'kind']);
});
test('outline: depth never jumps more than one level; repeated ids are dropped; to-dos have done', () => {
  const o = validateOutline({ id: 'o', items: [{ id: 'a', text: 'A', depth: 3 }, { id: 'b', depth: 5 }, { id: 'b', text: 'again' }, { id: 'c', kind: 'todo', due: 'tomorrow' }] });
  assert.deepEqual(o.items.map(i => i.depth), [0, 1, 0]);
  assert.equal(o.items.length, 3); assert.equal(o.items[2].done, false); assert.equal(o.items[2].due, undefined);
});

test('page: unsafe pictures and links are removed, unknown blocks dropped, SOP fields checked', () => {
  const p = validatePage({ id: 'p', template: 'sop', props: { version: 'v9', owner: 'A', reviewDate: '31/01/2027', status: 'whatever' },
    blocks: [{ id: 'x', type: 'image', src: 'javascript:alert(1)', caption: 'c' }, { id: 'y', type: 'script', text: 'no' }, { id: 'z', type: 'p', text: 't', url: 'javascript:x' }, { id: 'w', type: 'embed', ref: { tool: 'nope', doc: 'a' } }] });
  assert.deepEqual(p.props, { version: 'v9', owner: 'A' });
  assert.deepEqual(p.blocks.map(b => b.id), ['x', 'z']);
  assert.equal(p.blocks[0].src, undefined); assert.equal(p.blocks[1].url, undefined);
});

test('slides: items are own or ref; snapshot pictures must be safe; bad items dropped', () => {
  const d = validateDeck({ id: 'd', slides: [{ id: 's', items: [
    { id: 'a', own: { type: 'image', src: 'https://example.org/a.png' } },
    { id: 'b', ref: { tool: 'board', doc: 'b1', snapshot: { cards: [{ image: 'javascript:1', text: 'ok' }, { src: 'asset:' + 'a'.repeat(64) }] } } },
    { id: 'c' }, { id: 'e', own: { type: 'video' } }, { id: 'f', ref: { tool: 'board' } }] }] });
  const items = d.slides[0].items;
  assert.deepEqual(items.map(i => i.id), ['a', 'b']);
  assert.deepEqual(items[1].ref.snapshot, { cards: [{ text: 'ok' }, { src: 'asset:' + 'a'.repeat(64) }] });
  assert.equal(items[1].ref.srcRev, 0);
});

test('source status is worked out from what is stored, and never changes anything', () => {
  const it = DECK.slides[0].items[1], own = DECK.slides[0].items[0];
  assert.equal(refStatus(own, null, DECK), 'own');
  assert.equal(refStatus(it, { rev: 0 }, DECK), 'up-to-date');
  assert.equal(refStatus(it, { rev: 4 }, DECK), 'changed');
  assert.equal(refStatus(it, null, DECK), 'missing');
  assert.equal(refStatus(it, { rev: 4, deletedAt: 9 }, DECK), 'missing');
  assert.equal(refStatus(it, { rev: 4 }, { ...DECK, frozen: true }), 'frozen');
  assert.equal(it.ref.snapshot.items[0].text, 'Monday', 'the snapshot is untouched');
});

test('file format v3: all five tools round-trip; a v2 file opens with empty tool lists', async () => {
  const doc = await v1ToV2(F.small(), { now: 1 });
  Object.assign(doc, { maps: [MAP], outlines: [OUTLINE], pages: [PAGE], decks: [DECK], links: [LINK] });
  const f = toFile(doc); assert.equal(f.formatVersion, 3);
  const r = parseFile(JSON.stringify(f));
  assert.equal(r.formatVersion, 3); assert.equal(r.doc.nodes.length, doc.nodes.length);
  for (const k of TOOL_STORES) assert.equal(r.doc[k].length, 1, k);
  assert.deepEqual(r.doc.decks[0], DECK); assert.deepEqual(r.doc.links[0], LINK);
  const v2 = { ...f, formatVersion: 2 }; for (const k of [...TOOL_STORES, 'links']) delete v2[k];
  const r2 = parseFile(JSON.stringify(v2));
  assert.equal(r2.error, undefined); assert.equal(r2.formatVersion, 2);
  for (const k of [...TOOL_STORES, 'links']) assert.deepEqual(r2.doc[k], []);
  assert.deepEqual(validateTools({}), { maps: [], outlines: [], pages: [], decks: [], links: [] });
});

test('secrets: keys named like secrets and values that look like keys are removed', () => {
  const v = { apiKey: 'abc', nested: { token: 'x', ok: 'keep', list: ['sk-ant-' + 'a'.repeat(30), 'fine'] }, Authorization: 'Bearer ' + 'z'.repeat(20), text: 'my token is in a sentence' };
  const s = stripSecrets(v);
  assert.deepEqual(s, { nested: { ok: 'keep', list: [REDACTED, 'fine'] }, text: 'my token is in a sentence' });
  assert.equal(hasSecrets(s), false); assert.equal(hasSecrets(v), true);
  assert.equal(stripSecrets('ghp_' + 'A'.repeat(36)), REDACTED);
});

test('secrets never reach a file, a backup or the operation log', async () => {
  const key = 'sk-' + 'q'.repeat(40);
  const doc = await v1ToV2(F.small(), { now: 1 });
  doc.pages = [{ ...PAGE, ext: { apiKey: key, other: 1 } }];
  doc.nodes[0].ext = { token: key, keep: 'yes' };
  const f = toFile(doc);
  assert.equal(hasSecrets(f), false); assert.equal(JSON.stringify(f).includes(key), false);
  assert.equal(f.nodes[0].ext.keep, 'yes');
  const st = new V2Store(memoryAdapter(), { now: () => 100 });
  const S = F.small(); S.settingsSecret = { apiKey: key };
  const k = await st.keepCopy(S, 'test'); const back = await st.backupState(k);
  assert.equal(JSON.stringify(back).includes(key), false);
  const rows = await st.logRows({ txId: 't', ts: 1, actor: 'local', label: 'x', origin: 'edit', ops: [{ op: 'updateNode', store: 'nodes', id: 'n', data: { set: { ext: { apiKey: key } } }, prev: null }] });
  assert.equal(JSON.stringify(rows).includes(key), false);
});

test('store: tool documents save with rev + 1, go to the Trash, and keep their links (backlinks)', async () => {
  let t = 1000; const st = new V2Store(memoryAdapter(), { now: () => ++t });
  const a = await st.putToolDoc('outlines', { ...OUTLINE, rev: 99 });
  assert.equal(a.rev, 1, 'rev comes from the store, not the caller'); assert.equal(a.createdAt, a.updatedAt);
  const b = await st.putToolDoc('outlines', { ...a, title: 'Week 2' });
  assert.equal(b.rev, 2); assert.equal(b.createdAt, a.createdAt); assert.ok(b.updatedAt > a.updatedAt);
  assert.equal(await st.putToolDoc('outlines', { id: 'no good' }), null);
  await assert.rejects(() => st.putToolDoc('nodes', { id: 'x' }));
  await st.putToolDoc('decks', DECK); await st.putLink(LINK);
  assert.equal((await st.backlinks('outline', 'o1')).length, 1);
  assert.equal((await st.backlinks('outline', 'o1', 'i9')).length, 0);
  await st.deleteToolDoc('outlines', 'o1');
  assert.equal((await st.toolDocs('outlines')).length, 0);
  const gone = await st.toolDoc('outlines', 'o1');
  assert.ok(gone.deletedAt); assert.equal(gone.rev, 3);
  const deck = (await st.toolDocs('decks'))[0];
  assert.equal(refStatus(deck.slides[0].items[1], gone, deck), 'missing', 'slides keep the last copy');
  await st.deleteToolDoc('outlines', 'o1', { forever: true });
  assert.equal(await st.toolDoc('outlines', 'o1'), null);
});

test('saving boards never touches the other tools', async () => {
  const st = new V2Store(memoryAdapter(), { now: () => 5 });
  await st.initEmpty(); await st.migrate(F.small());
  await st.putToolDoc('maps', MAP); await st.putLink(LINK);
  const S = await st.load(); S.cards[Object.keys(S.cards)[0]].x = 999;
  await st.save(S);
  assert.equal((await st.toolDocs('maps')).length, 1); assert.equal((await st.links()).length, 1);
  const doc = await st.readDoc();
  assert.equal(doc.maps.length, 1); assert.deepEqual(doc.outlines, []);
});

test('page toolbar: sticky notes, columns, background and width are checked', () => {
  const p = validatePage({ id: 'pt', template: 'blank', background: '#F3ECDF', width: 'wide', blocks: [
    { id: 's1', type: 'sticky', text: 'Remember', color: 'pink' }, { id: 's2', type: 'sticky', text: 'x', color: 'purple' },
    { id: 'c1', type: 'columns', cols: ['a', 'b', 'c', 'd'] }, { id: 'c2', type: 'columns', cols: ['only'] }, { id: 'c3', type: 'columns', cols: [1, 'x'] }] });
  assert.equal(p.background, '#F3ECDF'); assert.equal(p.width, 'wide');
  assert.deepEqual(p.blocks.map(b => b.color || b.cols), ['pink', 'yellow', ['a', 'b', 'c'], ['only', ''], ['', 'x']]);
  const l = validatePage({ id: 'pl', blocks: [{ id: 'l1', type: 'link', text: 'Model', kind: 'speckle', url: 'https://app.speckle.systems/projects/x' }, { id: 'l2', type: 'link', url: 'javascript:alert(1)', kind: 'zip' }, { id: 'a1', type: 'p', text: 'x', align: 'center' }, { id: 'a2', type: 'table', rows: [['']], align: 'right' }] }).blocks;
  assert.deepEqual([l[0].kind, l[0].url, l[1].kind, l[1].url, l[2].align, l[3].align], ['speckle', 'https://app.speckle.systems/projects/x', 'web', undefined, 'center', undefined]);
  const bad = validatePage({ id: 'pb', background: 'url(javascript:x)', width: 'huge', blocks: [] });
  assert.equal(bad.background, undefined); assert.equal(bad.width, undefined);
});

test('map links (#29): only http, https, mailto or a card; a map without links is byte for byte the same', () => {
  const links = { web: { url: 'https://example.com/a?b=1' }, mail: { url: 'mailto:hello@example.com' }, card: { card: 'c1', board: 'b1', title: 'Card', extra: 1 }, js: { url: 'javascript:alert(1)' }, both: { url: 'data:text/html,x', card: 'c1' },
    mail2: { url: 'mailto:a@b.co\nBcc:x@y.zz' }, id: { card: '<b>' }, text: 'https://example.com', list: ['https://example.com'], empty: {}, board: { card: 'c2', board: 'not ok!', title: 'x'.repeat(500) } };
  const m = validateMap({ id: 'm', nodes: Object.fromEntries(Object.entries(links).map(([k, link]) => [k, { text: k, link }])), edges: [] });
  assert.deepEqual(m.nodes.web.link, links.web); assert.deepEqual(m.nodes.mail.link, links.mail); assert.deepEqual(m.nodes.card.link, { card: 'c1', board: 'b1', title: 'Card' });
  assert.deepEqual(m.nodes.board.link, { card: 'c2', title: 'x'.repeat(200) });
  for (const k of ['js', 'both', 'mail2', 'id', 'text', 'list', 'empty']) assert.deepEqual(m.nodes[k], { text: k }, k);
  assert.equal(JSON.stringify(validateMap(m)), JSON.stringify(m), 'a second check changes nothing');
  const old = validateMap(MAP); assert.equal(JSON.stringify(old).includes('"link"'), false); assert.equal(JSON.stringify(validateMap(JSON.parse(JSON.stringify(old)))), JSON.stringify(old));
});

test('page footnotes, mentions and code (#27 #28): checked on every save; a page without them is byte for byte the same', () => {
  const big = Array.from({ length: 600 }, (_, i) => ({ id: 'n' + i, text: 't' + i })), page = blocks => validatePage({ id: 'p', blocks }).blocks;
  const [a, b, c, d, e, f] = page([
    { id: 'a', type: 'p', text: 'x', notes: [{ id: 'n1', text: 'A book', url: 'https://example.com/a', card: 'c1', board: 'b1', extra: 1 }, { id: 'n2', text: 'Said in class', board: 'b1' }, { id: 'n3', text: '', url: 'javascript:alert(1)' },
      { id: 'n4', text: 'Kept words', url: 'data:text/html,x' }, { id: 'n1', text: 'same id' }, { id: '<b>', text: 'bad id' }, 'words', null, { id: 'n5', text: 7, url: 'https://example.com/b', card: 'not ok!', board: 'b1' }] },
    { id: 'b', type: 'list', items: ['x'], notes: big, mentions: [{ card: 'c1', board: 'b1', title: 'Card', extra: 1 }, { card: 'c1' }, { url: 'https://example.com' }, { card: '<b>' }, 'c2', { card: 'c2' }] },
    { id: 'c', type: 'divider', notes: [{ id: 'n', text: 'x' }], mentions: [{ card: 'c1' }] }, { id: 'd', type: 'code', text: 'if (a) {\n  b()\n}', align: 'center' }, { id: 'e', type: 'p', text: '', notes: [], mentions: 'x' },
    { id: 'f', type: 'image', notes: { id: 'n', text: 'x' }, mentions: Array.from({ length: 600 }, (_, i) => ({ card: 'k' + i })) }]);
  assert.deepEqual(a.notes, [{ id: 'n1', text: 'A book', url: 'https://example.com/a', card: 'c1', board: 'b1' }, { id: 'n2', text: 'Said in class' }, { id: 'n4', text: 'Kept words' }, { id: 'n5', text: '', url: 'https://example.com/b' }]);
  assert.equal(b.notes.length, 500); assert.deepEqual(b.mentions, [{ card: 'c1', board: 'b1', title: 'Card' }, { card: 'c2' }]);
  assert.deepEqual(c, { id: 'c', type: 'divider' }); assert.deepEqual(d, { id: 'd', type: 'code', text: 'if (a) {\n  b()\n}' }); assert.deepEqual(e, { id: 'e', type: 'p', text: '' }); assert.equal(f.notes, undefined); assert.equal(f.mentions.length, 500);
  const once = [a, b, c, d, e, f]; assert.equal(JSON.stringify(page(once)), JSON.stringify(once), 'a second check changes nothing');
  assert.equal(JSON.stringify(validatePage(JSON.parse(JSON.stringify(PAGE)))), JSON.stringify(PAGE));
});
