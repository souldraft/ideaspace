// Ideaspace Collaborate — the relay's rooms (platform-neutral: used by local.mjs on this computer and by worker.mjs online).
// The relay only matches people by a random room id and forwards opaque, already-encrypted strings between them.
// It never stores messages and cannot read them. Rules: one host per room; guests may only write to the host;
// at most 8 connections per room (people knocking included); 64 KB per message; a rate limit per connection;
// if the host's connection drops, the room waits 60 seconds for them to come back (guests are told 'away', then
// 'back'); rooms close after that, after 2 hours without traffic, or 4 hours after they began; at most 10 people
// may knock at a room in one minute. A connection can send "ping" to hear "pong".
export const LIMITS = { peers: 8, bytes: 65536, burst: 200, windowMs: 5000, idleMs: 2 * 3600 * 1000, hostGraceMs: 60000, maxMs: 4 * 3600 * 1000, joinsPerMin: 10 };
const ROOM_RE = /^[0-9a-f]{64}$/;

export class Relay {
  constructor({ now = () => Date.now(), tap = null } = {}) {
    this.now = now; this.tap = tap; // tap(direction, text): tests only, to prove nothing readable passes through
    this.rooms = new Map();          // room id -> { host, peers: Map(id -> conn), last }
    this.n = 0;
  }
  /** A new connection. send(text) delivers to it; close() ends it. Returns the connection id. */
  connect(send, close) { const id = 'c' + (++this.n).toString(36) + Math.random().toString(36).slice(2, 8); return { id, send, close, room: null, hits: [], role: null }; }
  /** One incoming text message from a connection. */
  message(conn, text) {
    if (this.tap) this.tap('in', text);
    if (text === 'ping') { try { conn.send('pong'); } catch {} return; }
    if (typeof text !== 'string' || text.length > LIMITS.bytes) return this.err(conn, 'size');
    const t = this.now(); conn.hits = conn.hits.filter(x => t - x < LIMITS.windowMs); conn.hits.push(t);
    if (conn.hits.length > LIMITS.burst) return this.err(conn, 'rate');
    let m; try { m = JSON.parse(text); } catch { return this.err(conn, 'bad'); }
    if (!m || typeof m !== 'object') return this.err(conn, 'bad');
    if (m.t === 'host' || m.t === 'join') {
      if (conn.room || !ROOM_RE.test(String(m.room)) || (conn.only && conn.only !== m.room)) return this.err(conn, 'bad');
      let r = this.rooms.get(m.room);
      let back = false;
      if (m.t === 'host') {
        if (r && r.host) return this.err(conn, 'taken');
        if (r) { r.host = conn.id; r.awayAt = 0; back = true; } // the host is back after their connection dropped
        else { r = { host: conn.id, peers: new Map(), last: t, awayAt: 0, born: t, joins: [] }; this.rooms.set(m.room, r); }
      } else { if (!r) return this.err(conn, 'no-room');
        r.joins = r.joins.filter(x => t - x < 60000); if (r.joins.length >= LIMITS.joinsPerMin) return this.err(conn, 'busy'); r.joins.push(t);
        if (r.peers.size >= LIMITS.peers) return this.err(conn, 'full'); }
      conn.room = m.room; conn.role = m.t; r.peers.set(conn.id, conn); r.last = t;
      this.out(conn, { t: 'hi', id: conn.id, host: r.host });
      if (back) for (const p of r.peers.values()) if (p.id !== conn.id) this.out(p, { t: 'back', host: conn.id });
      if (m.t === 'join') { const h = r.host && r.peers.get(r.host); if (h) this.out(h, { t: 'peer', id: conn.id }); }
      return;
    }
    const r = conn.room && this.rooms.get(conn.room); if (!r) return this.err(conn, 'no-room');
    r.last = t;
    if (m.t === 'to') {
      if (typeof m.d !== 'string') return this.err(conn, 'bad');
      if (conn.id !== r.host && m.to !== r.host) return this.err(conn, 'not-allowed'); // guests talk only to the host
      const dest = r.peers.get(m.to); if (!dest) return this.err(conn, 'gone');
      return this.out(dest, { t: 'from', from: conn.id, d: m.d });
    }
    if (m.t === 'kick') { if (conn.id !== r.host) return this.err(conn, 'not-allowed'); const p = r.peers.get(m.to); if (p && p.id !== r.host) { this.drop(p); try { p.close(); } catch {} } return; }
    return this.err(conn, 'bad');
  }
  /** A connection closed. If it was the host, the room ends for everyone. */
  drop(conn) {
    const r = conn.room && this.rooms.get(conn.room); if (!r || !r.peers.has(conn.id)) return;
    r.peers.delete(conn.id);
    if (conn.id === r.host) { // wait a little for the host to come back
      if (!r.peers.size) { this.rooms.delete(conn.room); return; }
      r.host = null; r.awayAt = this.now(); for (const p of r.peers.values()) this.out(p, { t: 'away' });
    } else { const h = r.host && r.peers.get(r.host); if (h) this.out(h, { t: 'gone', id: conn.id }); else if (!r.host && !r.peers.size) this.rooms.delete(conn.room); }
  }
  /** Close a host's room for good: everyone is told, and disconnected. */
  close(key, r, why) { for (const p of r.peers.values()) { this.out(p, { t: 'gone', id: r.host, host: true, why }); try { p.close(); } catch {} } this.rooms.delete(key); }
  /** Close rooms with no traffic for the idle limit, and rooms whose host didn't come back in time. Call now and then. */
  sweep() { const t = this.now(); for (const [k, r] of this.rooms) if (!r.host && t - r.awayAt > LIMITS.hostGraceMs) this.close(k, r, 'away'); else if (t - r.last > LIMITS.idleMs) this.close(k, r, 'idle'); else if (t - r.born > LIMITS.maxMs) this.close(k, r, 'time'); }
  out(conn, m) { const s = JSON.stringify(m); if (this.tap) this.tap('out', s); try { conn.send(s); } catch {} }
  err(conn, e) { this.out(conn, { t: 'err', e }); }
}
