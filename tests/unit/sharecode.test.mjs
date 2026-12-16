// #9: share codes are unpacked in one place, with limits (app/js/io/sharecode.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../../app/js/io/sharecode.js';
import { decodeShareCode } from '../../app/js/io/legacy.js';
const { unpackShare, LIMITS } = globalThis.IdeaspaceShare;

const pack = async obj => {
  const bytes = typeof obj === 'string' ? new TextEncoder().encode(obj) : obj instanceof Uint8Array ? obj : new TextEncoder().encode(JSON.stringify(obj));
  const z = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
  return Buffer.from(z).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const share = (n = 3) => ({ v: 1, title: 'T', root: 'b1', cards: Array.from({ length: n }, (_, i) => ({ id: 'c' + i, type: 'note', board: 'b1', text: 'x' })), conns: [] });

test('a normal share code unpacks, through both the app helper and the file reader', async () => {
  const code = await pack(share(20));
  assert.equal((await unpackShare(code)).cards.length, 20);
  assert.equal((await decodeShareCode(code)).cards.length, 20);
});
test('a code longer than 200,000 characters is refused before any decoding', async () => {
  await assert.rejects(unpackShare('A'.repeat(LIMITS.code + 1)), /too long/);
});
test('a code that unpacks to 50 MB is refused quickly, without building the 50 MB', async () => {
  const bomb = await pack(new Uint8Array(50 * 1024 * 1024).fill(32)); // 50 MB of spaces packs to a few kB
  assert.ok(bomb.length < LIMITS.code, 'the bomb fits in a link');
  const t = Date.now(); await assert.rejects(unpackShare(bomb), /too large/); assert.ok(Date.now() - t < 2000, 'refused within 2 s');
});
test('not a share: wrong version, bad root, too many cards or lines, not JSON, bad characters', async () => {
  await assert.rejects(unpackShare(await pack({ ...share(), v: 2 })), /version/);
  await assert.rejects(unpackShare(await pack({ ...share(), root: '../x"' })), /no board/);
  await assert.rejects(unpackShare(await pack(share(LIMITS.cards + 1))), /too many cards/);
  await assert.rejects(unpackShare(await pack({ ...share(), conns: Array.from({ length: LIMITS.conns + 1 }, (_, i) => ({ id: 'k' + i })) })), /too many lines/);
  await assert.rejects(unpackShare(await pack('not json')), /damaged/);
  await assert.rejects(unpackShare('abc$%^'), /not a share code/);
  await assert.rejects(unpackShare(''), /empty/);
});
