// Unit tests for the checks every file, share link, backup and paste goes through (app/js/safety.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './load-app.mjs';
const app = loadApp(['core.js', 'safety.js']);
const sanitizeCard = app.get('sanitizeCard'), sanitizeConn = app.get('sanitizeConn'), safeUrl = app.get('safeUrl');

test('web addresses: only http(s) are allowed', () => {
  assert.equal(safeUrl('https://example.com/a'), 'https://example.com/a');
  assert.equal(safeUrl('javascript:alert(1)'), null);
  assert.equal(safeUrl('data:text/html,<b>x</b>'), null);
  assert.equal(safeUrl(''), null);
});

test('a normal note passes through unchanged', () => {
  const c = { id: 'abc1234', type: 'note', board: 'home', x: 10, y: 20, w: 240, text: 'Hello', title: 'Heading', sub: 'Sub', color: 'yellow', tcolor: '#2563c9' };
  assert.deepEqual({ ...sanitizeCard(c) }, c);
});

test('unknown card types and bad ids are refused', () => {
  assert.equal(sanitizeCard({ id: 'abc1234', type: 'script' }), null);
  assert.equal(sanitizeCard({ id: '<img onerror>', type: 'note' }), null);
  assert.equal(sanitizeCard(null), null);
  assert.equal(sanitizeCard([1, 2]), null);
});

test('dangerous links and pictures are removed', () => {
  const c = sanitizeCard({ id: 'abc1234', type: 'link', url: 'javascript:alert(1)', img: 'javascript:x', src: 'data:text/html,x' });
  assert.equal(c.url, undefined); assert.equal(c.img, undefined); assert.equal(c.src, undefined);
  const ok = sanitizeCard({ id: 'abc1235', type: 'image', src: 'data:image/png;base64,iVBORw0KGgo=' });
  assert.match(ok.src, /^data:image\/png/);
});

test('colours must be real colours', () => {
  const c = sanitizeCard({ id: 'abc1234', type: 'note', tcolor: 'red;background:url(x)', color: 'expression(alert(1))' });
  assert.equal(c.tcolor, undefined); assert.equal(c.color, undefined);
});

test('prototype tricks and objects in unknown fields are dropped', () => {
  const evil = JSON.parse('{"id":"abc1234","type":"note","__proto__":{"polluted":true},"constructor":"x","extra":{"a":1}}');
  const c = sanitizeCard(evil);
  assert.equal(c.polluted, undefined); assert.equal(Object.prototype.polluted, undefined);
  assert.equal(Object.hasOwn(c, 'constructor'), false); assert.equal(c.extra, undefined);
});

test('huge text is capped and numbers are kept in range', () => {
  const c = sanitizeCard({ id: 'abc1234', type: 'note', text: 'x'.repeat(2100000), x: 1e20, y: 'NaN' });
  assert.equal(c.text.length, 2000000);
  assert.ok(c.x === undefined || Math.abs(c.x) <= 1e13);
});

test('to-do items are cleaned', () => {
  const c = sanitizeCard({ id: 'abc1234', type: 'todo', items: [{ id: 'i1', t: 'Milk', d: 1 }, null, 'x', { t: 5 }] });
  assert.equal(c.items.length, 2); assert.equal(c.items[0].d, true); assert.equal(c.items[1].t, '5');
});

test('lines need valid card ids at both ends', () => {
  assert.ok(sanitizeConn({ id: 'k123456', from: 'abc1234', to: 'abc1235' }));
  assert.equal(sanitizeConn({ id: 'k123456', from: 'abc1234', to: '"><script>' }), null);
});

test('every colour format the app itself stores still passes', () => {
  const c = sanitizeCard({ id: 'abc1234', type: 'shape', color: 'yellow', stroke: '#1e1e1e', fill: 'transparent', tcolor: '#2563c9', gc: 'rgba(0, 0, 0, .5)', bg: 'hsl(30 40% 50%)' });
  assert.deepEqual([c.color, c.stroke, c.fill, c.tcolor, c.gc, c.bg], ['yellow', '#1e1e1e', 'transparent', '#2563c9', 'rgba(0, 0, 0, .5)', 'hsl(30 40% 50%)']);
});

test('#146: boards and the other tools use the same limits', async () => {
  const { readFileSync } = await import('node:fs'), { LIMITS } = await import('../../app/js/model/types.js');
  const m = readFileSync(new URL('../../app/js/safety.js', import.meta.url), 'utf8').match(/CARD_LIMITS = \{([^}]+)\}/)[1];
  const got = Object.fromEntries(m.split(',').map(x => x.split(':').map(y => y.trim())).map(([k, v]) => [k, +v]));
  for (const [k, v] of Object.entries(got)) assert.equal(LIMITS[k], v, k);
});
