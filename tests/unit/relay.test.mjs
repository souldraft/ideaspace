import test from 'node:test';
import assert from 'node:assert/strict';
import { Relay, LIMITS } from '../../relay/room.mjs';

const ROOM = 'a'.repeat(64);
function mk(relay) { const got = []; let closed = false; const c = relay.connect(s => got.push(JSON.parse(s)), () => { closed = true; }); return { c, got, closed: () => closed }; }

test('relay: a host opens a room; a guest joins; the host hears about it', () => {
  const r = new Relay(), h = mk(r), g = mk(r);
  r.message(h.c, JSON.stringify({ t: 'host', room: ROOM }));
  r.message(g.c, JSON.stringify({ t: 'join', room: ROOM }));
  assert.equal(h.got[0].t, 'hi'); assert.equal(g.got[0].t, 'hi'); assert.equal(g.got[0].host, h.c.id);
  assert.deepEqual(h.got[1], { t: 'peer', id: g.c.id });
});
test('relay: guests write only to the host; the host writes to anyone; messages pass through unchanged', () => {
  const r = new Relay(), h = mk(r), g1 = mk(r), g2 = mk(r);
  r.message(h.c, JSON.stringify({ t: 'host', room: ROOM }));
  r.message(g1.c, JSON.stringify({ t: 'join', room: ROOM })); r.message(g2.c, JSON.stringify({ t: 'join', room: ROOM }));
  r.message(g1.c, JSON.stringify({ t: 'to', to: g2.c.id, d: 'x' }));
  assert.equal(g1.got.at(-1).e, 'not-allowed'); assert.ok(!g2.got.some(m => m.t === 'from'));
  r.message(g1.c, JSON.stringify({ t: 'to', to: h.c.id, d: 'sealed-1' }));
  assert.deepEqual(h.got.at(-1), { t: 'from', from: g1.c.id, d: 'sealed-1' });
  r.message(h.c, JSON.stringify({ t: 'to', to: g2.c.id, d: 'sealed-2' }));
  assert.deepEqual(g2.got.at(-1), { t: 'from', from: h.c.id, d: 'sealed-2' });
});
test('relay: one host per room; no joining a room that does not exist; bad room ids refused', () => {
  const r = new Relay(), a = mk(r), b = mk(r), c = mk(r), d = mk(r);
  r.message(a.c, JSON.stringify({ t: 'host', room: ROOM })); r.message(b.c, JSON.stringify({ t: 'host', room: ROOM }));
  assert.equal(b.got[0].e, 'taken');
  r.message(c.c, JSON.stringify({ t: 'join', room: 'b'.repeat(64) })); assert.equal(c.got[0].e, 'no-room');
  r.message(d.c, JSON.stringify({ t: 'join', room: '../etc' })); assert.equal(d.got[0].e, 'bad');
});
test('relay: size, rate and room-size limits', () => {
  let t = 0; const r = new Relay({ now: () => t }), h = mk(r);
  r.message(h.c, 'x'.repeat(LIMITS.bytes + 1)); assert.equal(h.got.at(-1).e, 'size');
  r.message(h.c, JSON.stringify({ t: 'host', room: ROOM }));
  for (let i = 0; i < LIMITS.burst + 1; i++) r.message(h.c, JSON.stringify({ t: 'to', to: 'nobody', d: '' }));
  assert.equal(h.got.at(-1).e, 'rate');
  t += LIMITS.windowMs + 1;
  const gs = Array.from({ length: LIMITS.peers }, () => mk(r)); gs.forEach(g => r.message(g.c, JSON.stringify({ t: 'join', room: ROOM })));
  assert.equal(gs.at(-1).got[0].e, 'full'); assert.equal(gs[0].got[0].t, 'hi');
});
test('relay: when a guest leaves, the host is told; when the host drops, guests wait; if the host does not return in time, the room ends', () => {
  let t = 0; const r = new Relay({ now: () => t }), h = mk(r), g1 = mk(r), g2 = mk(r);
  r.message(h.c, JSON.stringify({ t: 'host', room: ROOM }));
  r.message(g1.c, JSON.stringify({ t: 'join', room: ROOM })); r.message(g2.c, JSON.stringify({ t: 'join', room: ROOM }));
  r.drop(g1.c); assert.deepEqual(h.got.at(-1), { t: 'gone', id: g1.c.id });
  r.drop(h.c); assert.deepEqual(g2.got.at(-1), { t: 'away' }); assert.ok(!g2.closed()); assert.equal(r.rooms.size, 1);
  t += LIMITS.hostGraceMs + 1; r.sweep(); assert.equal(g2.got.at(-1).host, true); assert.ok(g2.closed()); assert.equal(r.rooms.size, 0);
});
test('relay: a host whose connection dropped can take the room back; guests are told and can write to the new connection', () => {
  const r = new Relay(), h = mk(r), g = mk(r), h2 = mk(r);
  r.message(h.c, JSON.stringify({ t: 'host', room: ROOM })); r.message(g.c, JSON.stringify({ t: 'join', room: ROOM }));
  r.drop(h.c);
  r.message(h2.c, JSON.stringify({ t: 'host', room: ROOM }));
  assert.equal(h2.got[0].t, 'hi'); assert.deepEqual(g.got.at(-1), { t: 'back', host: h2.c.id });
  r.message(g.c, JSON.stringify({ t: 'to', to: h2.c.id, d: 'sealed' })); assert.deepEqual(h2.got.at(-1), { t: 'from', from: g.c.id, d: 'sealed' });
  const h3 = mk(r); r.message(h3.c, JSON.stringify({ t: 'host', room: ROOM })); assert.equal(h3.got[0].e, 'taken');
});
test('relay: only the host can remove someone; idle rooms close', () => {
  let t = 0; const r = new Relay({ now: () => t }), h = mk(r), g = mk(r), g2 = mk(r);
  r.message(h.c, JSON.stringify({ t: 'host', room: ROOM })); r.message(g.c, JSON.stringify({ t: 'join', room: ROOM })); r.message(g2.c, JSON.stringify({ t: 'join', room: ROOM }));
  r.message(g.c, JSON.stringify({ t: 'kick', to: g2.c.id })); assert.equal(g.got.at(-1).e, 'not-allowed'); assert.ok(!g2.closed());
  r.message(h.c, JSON.stringify({ t: 'kick', to: g2.c.id })); assert.ok(g2.closed());
  t += LIMITS.idleMs + 1; r.sweep(); assert.equal(r.rooms.size, 0); assert.ok(g.closed());
});
