// Ideaspace Collaborate — the hosted relay: a Cloudflare Worker with one Durable Object ("Room") per live session.
// The rules are the same as on your own computer (room.mjs). It forwards sealed strings, stores no message, writes no
// log, and holds no key or password. How to put it online: relay/README.md.
// Cloudflare puts a quiet room to sleep and wipes its memory while the connections stay open, so what the room needs to
// know (who is host, when it began) is kept with each connection and read back when it wakes.
import { Relay, LIMITS } from './room.mjs';

/** Only these pages may connect: the live app, its future address, and Ideaspace run from your own computer. */
const PAGES = /^(https:\/\/(souldraft\.github\.io|(www\.)?getideaspace\.com)|https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?)$/;
const QUIET_MS = 30000;   // a connection that never says which room it wants is closed
const MAX_SOCKETS = 16;   // per room, silent ones included
const say = (status, text) => new Response(text + '\n', { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'x-content-type-options': 'nosniff' } });

export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname, m = /^\/ws\/([0-9a-f]{64})$/.exec(path);
    if (!m) return path === '/' ? say(200, 'Ideaspace relay. It passes sealed messages between browsers in a live session and keeps nothing.') : say(404, 'Not found');
    if ((req.headers.get('upgrade') || '').toLowerCase() !== 'websocket') return say(426, 'WebSocket only');
    if (!PAGES.test(req.headers.get('origin') || '')) return say(403, 'Not from this page');
    if (env.CONNECTS && !(await env.CONNECTS.limit({ key: req.headers.get('cf-connecting-ip') || '?' })).success) return say(429, 'Too many tries. Wait a minute.');
    return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req);
  }
};

export class Room {
  constructor(ctx) {
    this.ctx = ctx; this.relay = new Relay(); this.conns = new Map(); this.saved = ''; this.alarmAt = undefined;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); // answered without waking the room
    let newest = null;
    for (const ws of ctx.getWebSockets()) { // awake again: put the room back together
      const a = ws.deserializeAttachment(); if (!a) continue;
      const c = this.add(ws, a.only, a.at); c.id = a.id; c.role = a.role; c.room = a.room;
      if (a.r && (!newest || a.r.v > newest.r.v)) newest = a;
    }
    this.v = newest ? newest.r.v : 0;
    if (newest) { const { host, last, awayAt, born } = newest.r, peers = new Map();
      for (const c of this.conns.values()) if (c.room) peers.set(c.id, c);
      this.relay.rooms.set(newest.room, { host, last, awayAt, born, joins: [], peers }); }
  }
  add(ws, only, at) {
    const c = this.relay.connect(s => ws.send(s), () => { this.conns.delete(ws); try { ws.serializeAttachment(null); } catch {} try { ws.close(1000); } catch {} });
    c.only = only; c.at = at; this.conns.set(ws, c); return c;
  }
  async fetch(req) {
    if (this.ctx.getWebSockets().length >= MAX_SOCKETS) return say(429, 'This room is busy');
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server); this.add(server, new URL(req.url).pathname.slice(4), Date.now());
    this.saved = ''; await this.keep();
    return new Response(null, { status: 101, webSocket: client });
  }
  async webSocketMessage(ws, text) { const c = this.conns.get(ws); if (!c) return; this.relay.message(c, text); await this.keep(); }
  async webSocketClose(ws) { await this.left(ws); }
  async webSocketError(ws) { await this.left(ws); }
  async left(ws) { const c = this.conns.get(ws); if (c) { this.conns.delete(ws); this.relay.drop(c); } try { ws.close(1000); } catch {} await this.keep(); }
  async alarm() {
    this.alarmAt = null; this.relay.sweep(); const t = Date.now();
    for (const c of [...this.conns.values()]) if (!c.room && t - c.at >= QUIET_MS) c.close();
    await this.keep();
  }
  /** Remember the room with each connection (only when something changed), and set the next clock. */
  async keep() {
    const [r] = this.relay.rooms.values(), sig = JSON.stringify([r && [r.host, r.awayAt, Math.floor(r.last / 60000)], [...this.conns.values()].map(c => [c.id, c.room])]);
    if (sig !== this.saved) { this.saved = sig; const v = ++this.v;
      for (const [ws, c] of this.conns) try { ws.serializeAttachment({ id: c.id, role: c.role, room: c.room, only: c.only, at: c.at, r: r && c.room ? { v, host: r.host, last: r.last, awayAt: r.awayAt, born: r.born } : null }); } catch {} }
    const due = [...this.conns.values()].filter(c => !c.room).map(c => c.at + QUIET_MS);
    if (r) due.push(r.host ? Math.min(r.born + LIMITS.maxMs, r.last + LIMITS.idleMs) + 50 : r.awayAt + LIMITS.hostGraceMs + 50);
    if (this.alarmAt === undefined) this.alarmAt = await this.ctx.storage.getAlarm();
    const next = due.length ? Math.min(...due) : null;
    if (next === null) { if (this.alarmAt) { this.alarmAt = null; await this.ctx.storage.deleteAlarm(); } }
    else if (!this.alarmAt || next < this.alarmAt) { this.alarmAt = next; await this.ctx.storage.setAlarm(next); } // an alarm that comes early only looks and sets the next one
  }
}
