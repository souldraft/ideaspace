// The v2 validator: the one gate for data from files, links, clips, the CLI and the MCP server.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateNode, validateEdge, validateBoard, validateDoc, safeColor } from '../../app/js/model/validate.js';
import { parseFile, toFile } from '../../app/js/io/format.js';
import { v1ToV2 } from '../../app/js/store/convert.js';
import * as F from './fixtures.mjs';

test('a clean node passes unchanged', () => {
  const n = { id: 'n1', type: 'note', boardId: 'home', parentId: null, x: 1, y: 2, w: 3, createdAt: 1, updatedAt: 2, content: { heading: 'H', sub: 'S', text: 'T' }, style: { color: 'yellow', textColor: '#112233' }, tags: ['a'] };
  assert.deepEqual(validateNode(n), n);
});

test('hostile nodes are cleaned or refused', () => {
  assert.equal(validateNode({ id: 'x', type: 'script' }), null);
  assert.equal(validateNode({ id: '"><img>', type: 'note' }), null);
  const n = validateNode(JSON.parse('{"id":"n1","type":"link","__proto__":{"p":1},"content":{"url":"javascript:alert(1)","image":"data:text/html,x","pageTitle":"' + 'x'.repeat(60000) + '"},"style":{"color":"expression(alert(1))","opacity":5},"x":1e99,"ext":{"img":"javascript:x","fn":{"constructor":1,"ok":2}}}'));
  assert.equal(n.content.url, undefined); assert.equal(n.content.image, undefined); assert.equal(n.content.pageTitle.length, 50000);
  assert.equal(n.style.color, undefined); assert.equal(n.style.opacity, undefined); assert.equal(n.x, undefined);
  assert.equal(n.ext.img, undefined); assert.deepEqual(n.ext.fn, { ok: 2 }); assert.equal(Object.prototype.p, undefined);
});

test('asset references must be real hashes', () => {
  assert.equal(validateNode({ id: 'i', type: 'image', content: { image: 'asset:../../etc' } }).content.image, undefined);
  const h = 'a'.repeat(64);
  assert.equal(validateNode({ id: 'i', type: 'image', content: { image: 'asset:' + h } }).content.image, 'asset:' + h);
});

test('edges and boards', () => {
  assert.equal(validateEdge({ id: 'e', from: 'a', to: '<x>' }), null);
  assert.deepEqual(validateEdge({ id: 'e', from: 'a', to: 'b', style: { head: 'sideways', color: 'red' } }).style, { color: 'red' });
  assert.equal(validateBoard({ id: 'b', title: 'T', color: 'url(x)' }).color, undefined);
});

test('colours', () => {
  for (const ok of ['#fff', '#2563c9', 'yellow', 'rgba(0,0,0,.5)', 'hsl(30 40% 50%)', '']) assert.equal(safeColor(ok), ok);
  for (const bad of ['red;x:y', 'var(--a)', 'url(x)', 'expression(1)', 5]) assert.equal(safeColor(bad), undefined);
});

test('documents: edges to missing nodes are dropped', () => {
  const d = validateDoc({ nodes: [{ id: 'a', type: 'note' }], edges: [{ id: 'e', from: 'a', to: 'zz' }] });
  assert.equal(d.edges.length, 0);
});

test('file format v2: write, read back, refuse newer versions and other files', async () => {
  const doc = await v1ToV2(F.small(), { now: 1 });
  const text = JSON.stringify(toFile(doc, { kind: 'board', root: 'b1' }));
  const r = parseFile(text);
  assert.equal(r.kind, 'board'); assert.equal(r.root, 'b1');
  assert.equal(r.doc.nodes.length, doc.nodes.length);
  assert.match(parseFile(JSON.stringify({ format: 'ideaspace', formatVersion: 4 })).error, /newer Ideaspace/);
  assert.match(parseFile('{nope').error, /damaged/);
  assert.match(parseFile('{"cards":{}}').error, /not an Ideaspace v2/);
});
