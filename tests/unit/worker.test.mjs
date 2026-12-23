// The hosted relay (relay/worker.mjs) with a stand-in for Cloudflare: the front door, sleeping rooms, and the clocks.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { Room } from '../../relay/worker.mjs';
import { LIMITS } from '../../relay/room.mjs';

globalThis.WebSocketRequestResponsePair = class { constructor(a, b) { this.a = a; this.b = b; } };
const ROOM = 'a'.repeat(64);
class Ws { constructor() { this.got = []; this.open = true; this.kept = null; } send(s) { if (!this.open) throw new Error('closed'); this.got.push(JSON.parse(s)); } close() { this.open = false; } serializeAttachment(v) { this.kept = JSON.stringify(v); assert.ok(this.kept.length < 2048); } deserializeAttachment() { return JSON.parse(this.kept); } get last() { return this.got.at(-1); } }
/** A room whose memory is wiped between any two events. */
function world(t) {
  t.mock.timers.enable({ apis: ['Date'], now: 1e12 }); const w = { socks: [], at: null, writes: 0 };
  const ctx = { getWebSockets: () => w.socks.filter(s => s.open), acceptWebSocket: s => w.socks.push(s), setWebSocketAutoResponse() {}, storage: { getAlarm: async () => w.at, setAlarm: async a => { w.at = a; w.writes++; }, deleteAlarm: async () => { w.at = null; } } };
  w.connect = async () => { const ws = new Ws(); globalThis.WebSocketPair = class { constructor() { this[0] = {}; this[1] = ws; } }; const R = globalThis.Response; globalThis.Response = class { constructor(b, i) { this.status = i.status; } }; try { assert.equal((await new Room(ctx).fetch({ url: 'https://x/ws/' + ROOM })).status, 101); } finally { globalThis.Response = R; } return ws; };
  w.say = (ws, m) => new Room(ctx).webSocketMessage(ws, typeof m === 'string' ? m : JSON.stringify(m));
  w.leave = async ws => { ws.open = false; w.socks.push(); const all = ctx.getWebSockets; ctx.getWebSockets = () => w.socks.filter(s => s.open || s === ws); await new Room(ctx).webSocketClose(ws); ctx.getWebSockets = all; };
  w.pass = async ms => { const end = Date.now() + ms; while (w.at !== null && w.at <= end) { if (w.at > Date.now()) t.mock.timers.setTime(w.at); w.at = null; await new Room(ctx).alarm(); } t.mock.timers.setTime(end); };
  w.host = async () => { const ws = await w.connect(); await w.say(ws, { t: 'host', room: ROOM }); return ws; }; w.join = async () => { const ws = await w.connect(); await w.say(ws, { t: 'join', room: ROOM }); return ws; };
  return w;
}
const ask = (path, h = {}, env = {}) => worker.fetch({ url: 'https://relay.example' + path, headers: { get: k => h[k] ?? null } }, { ROOMS: { idFromName: n => n, get: n => ({ fetch: async () => ({ status: 101, n }) }) }, ...env });
const good = { upgrade: 'websocket', origin: 'https://souldraft.github.io' };

test('hosted relay: only Ideaspace’s own pages get in, only with a proper room, and not too often', async () => {
  assert.equal((await ask('/ws/' + ROOM, good)).status, 101);
  for (const origin of ['https://getideaspace.com', 'http://localhost:8765']) assert.equal((await ask('/ws/' + ROOM, { ...good, origin })).status, 101);
  for (const origin of [undefined, 'null', 'https://evil.example', 'https://souldraft.github.io.evil.example', 'https://evil-getideaspace.com', 'http://souldraft.github.io', 'http://localhost.evil.example']) assert.equal((await ask('/ws/' + ROOM, { ...good, origin })).status, 403, String(origin));
  assert.equal((await ask('/ws/' + ROOM, { origin: good.origin })).status, 426);
  for (const p of ['/ws', '/ws/', '/ws/abc', '/ws/' + 'A'.repeat(64), '/ws/' + ROOM + '/x', '/admin']) assert.equal((await ask(p, good)).status, 404, p);
  assert.equal((await ask('/ws/' + ROOM, good, { CONNECTS: { limit: async () => ({ success: false }) } })).status, 429);
});
test('hosted relay: a room that sleeps between messages still knows its people and passes sealed messages unchanged', async t => {
  const w = world(t), h = await w.host(), g = await w.join(), g2 = await w.join(), host = h.got[0].id, gid = g.got[0].id;
  assert.equal(g.got[0].host, host); assert.deepEqual(h.got[1], { t: 'peer', id: gid });
  await w.say(g, { t: 'to', to: host, d: 'sealed-1' }); assert.deepEqual(h.last, { t: 'from', from: gid, d: 'sealed-1' });
  await w.say(h, { t: 'to', to: gid, d: 'sealed-2' }); assert.deepEqual(g.last, { t: 'from', from: host, d: 'sealed-2' });
  await w.say(g, { t: 'to', to: g2.got[0].id, d: 'x' }); assert.equal(g.last.e, 'not-allowed');
  const n = h.got.length; await w.say(h, { t: 'kick', to: gid }); assert.equal(g.open, false); await w.say(g, { t: 'to', to: host, d: 'still here' });
  assert.ok(!h.got.slice(n).some(m => m.t === 'from'), 'a removed person is not heard');
  await w.leave(g2); assert.deepEqual(h.last, { t: 'gone', id: g2.got[0].id });
});
test('hosted relay: a second host and a wrong room are refused', async t => {
  const w = world(t); await w.host(); const x = await w.host(); assert.equal(x.last.e, 'taken');
  const y = await w.connect(); await w.say(y, { t: 'join', room: 'b'.repeat(64) }); assert.equal(y.last.e, 'bad');
});
test('hosted relay: the host may come back within a minute; if not, the room ends for everyone', async t => {
  const w = world(t), h = await w.host(), g = await w.join(); await w.leave(h); assert.deepEqual(g.last, { t: 'away' });
  await w.pass(40000); assert.ok(g.open); const h2 = await w.host(); assert.equal(g.last.t, 'back'); await w.pass(120000); assert.ok(g.open && h2.open);
  await w.leave(h2); await w.pass(61000); assert.equal(g.open, false); assert.equal(g.last.host, true);
  const late = await w.join(); assert.equal(late.last.e, 'no-room');
});
test('hosted relay: a session ends after 4 hours, or 2 hours without changes, and says why', async t => {
  const w = world(t), h = await w.host(), g = await w.join();
  for (let i = 0; i < 7; i++) { await w.pass(30 * 60000); assert.ok(h.open, 'half hour ' + i); await w.say(h, { t: 'to', to: g.got[0].id, d: 'x' }); }
  await w.pass(31 * 60000); assert.equal(h.open, false); assert.equal(h.last.why, 'time'); assert.equal(g.last.why, 'time');
  const h2 = await w.host(); await w.pass(LIMITS.idleMs + 61000); assert.equal(h2.last.why, 'idle'); assert.equal(h2.open, false);
  assert.equal(w.at, null, 'an empty room sets no clock'); assert.ok(w.writes < 25, 'few writes: ' + w.writes);
});
test('hosted relay: a connection that says nothing is closed after half a minute; the others stay', async t => {
  const w = world(t), h = await w.host(), quiet = await w.connect(); await w.pass(29000); assert.ok(quiet.open); await w.pass(2000); assert.equal(quiet.open, false); assert.ok(h.open);
});
test('relay: ping is answered; at most 10 people a minute may knock at one room', async t => {
  const w = world(t); await w.host();
  const { Relay } = await import('../../relay/room.mjs'); let now = 0; const r = new Relay({ now: () => now }), mk = () => { const got = [], c = r.connect(s => got.push(s), () => {}); return { c, got }; };
  const h = mk(); r.message(h.c, 'ping'); assert.equal(h.got[0], 'pong'); r.message(h.c, JSON.stringify({ t: 'host', room: ROOM }));
  const go = () => { const g = mk(); r.message(g.c, JSON.stringify({ t: 'join', room: ROOM })); const m = JSON.parse(g.got[0]); r.drop(g.c); return m; };
  for (let i = 0; i < 10; i++) assert.equal(go().t, 'hi'); assert.equal(go().e, 'busy'); now += 60001; assert.equal(go().t, 'hi');
});
