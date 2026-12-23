// Runs the real hosted relay (relay/worker.mjs) on this computer, with a small stand-in for Cloudflare. Tests only.
// Usage: node test/worker-shim.mjs [port]    RELAY_TAP=<file> writes every message; SLEEPY=1 wipes the room's memory
// after every event, as Cloudflare does to a quiet room (only connections, what is kept with them, and the alarm stay).
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
const PORT = Number(process.argv[2] || 8788), SLEEPY = !!process.env.SLEEPY, TAP = process.env.RELAY_TAP ? fs.createWriteStream(process.env.RELAY_TAP, { flags: 'a' }) : null;

class Sock { // the server's end of a connection
  constructor() { this.kept = null; this.readyState = 1; this.early = []; this.out = null; this.shut = null; }
  send(s) { if (this.readyState !== 1) throw new Error('closed'); if (this.out) this.out(s); else this.early.push(s); }
  close() { if (this.readyState > 1) return; this.readyState = 2; if (this.shut) this.shut(); }
  serializeAttachment(v) { const j = JSON.stringify(v); if (j.length > 2048) throw new Error('attachment too big'); this.kept = j; }
  deserializeAttachment() { return this.kept ? JSON.parse(this.kept) : null; }
}
globalThis.WebSocketPair = class { constructor() { const s = new Sock(); this[0] = { server: s }; this[1] = s; } };
globalThis.WebSocketRequestResponsePair = class { constructor(a, b) { this.a = a; this.b = b; } };
const Plain = globalThis.Response;
globalThis.Response = function (body, init = {}) { return init.status === 101 ? { status: 101, webSocket: init.webSocket } : new Plain(body, init); };
const { default: worker, Room } = await import('../../relay/worker.mjs');

const rooms = new Map();
class Box { // one Durable Object: what survives sleep is here; the Room in it may be thrown away
  constructor() { this.socks = []; this.at = null; this.auto = null; this.room = null; this.chain = Promise.resolve();
    this.ctx = { acceptWebSocket: s => this.socks.push(s), getWebSockets: () => this.socks.filter(s => s.readyState < 3), setWebSocketAutoResponse: p => { this.auto = p; },
      storage: { getAlarm: async () => this.at, deleteAlarm: async () => { clearTimeout(this.t); this.at = null; }, setAlarm: async at => { clearTimeout(this.t); this.at = at; this.t = setTimeout(() => { this.at = null; this.run(r => r.alarm()); }, Math.min(Math.max(0, at - Date.now()), 2 ** 31 - 1)); this.t.unref(); } } }; }
  run(fn) { return this.chain = this.chain.then(async () => {
    if (!this.room) { this.room = new Room(this.ctx); if (TAP) this.room.relay.tap = (d, t) => TAP.write(d + ' ' + t + '\n'); }
    try { return await fn(this.room); } finally { if (SLEEPY) this.room = null; } }).catch(e => { console.error(e); process.exitCode = 1; }); }
}
const env = { ROOMS: { idFromName: n => n, get: n => { if (!rooms.has(n)) rooms.set(n, new Box()); const box = rooms.get(n); return { fetch: req => box.run(r => r.fetch(req)), box }; } } };

const head = (op, len) => { if (len < 126) return Buffer.from([0x80 | op, len]); if (len < 65536) { const b = Buffer.alloc(4); b[0] = 0x80 | op; b[1] = 126; b.writeUInt16BE(len, 2); return b; } const b = Buffer.alloc(10); b[0] = 0x80 | op; b[1] = 127; b.writeBigUInt64BE(BigInt(len), 2); return b; };
const request = req => new Request(`http://localhost:${PORT}${req.url}`, { headers: Object.fromEntries(Object.entries(req.headers).filter(([k]) => ['origin', 'cf-connecting-ip'].includes(k))) });
/** Node's Request drops "upgrade" and may drop "origin": hand them over as they came. */
const asWorker = req => { const r = request(req); return { url: r.url, method: req.method, headers: { get: k => req.headers[k.toLowerCase()] ?? null } }; };
const server = http.createServer(async (req, res) => { const r = await worker.fetch(asWorker(req), env); res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(await r.text()); });
server.on('upgrade', async (req, socket) => {
  socket.on('error', () => {});
  const r = await worker.fetch(asWorker(req), env);
  if (!r || r.status !== 101) { socket.end(`HTTP/1.1 ${r ? r.status : 500} No\r\nConnection: close\r\n\r\n`); return; }
  const s = r.webSocket.server, box = rooms.get(req.url.slice(4)); let buf = Buffer.alloc(0), parts = [], over = false;
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n'); socket.setNoDelay(true);
  s.out = t => { const p = Buffer.from(t, 'utf8'); socket.write(Buffer.concat([head(1, p.length), p])); }; s.early.splice(0).forEach(s.out);
  s.shut = () => { try { socket.write(head(8, 0)); socket.end(); } catch {} };
  const gone = () => { if (over) return; over = true; if (s.readyState < 2) s.readyState = 2; box.run(r => r.webSocketClose(s, 1000, '', true)).then(() => { s.readyState = 3; box.socks = box.socks.filter(x => x !== s); }); };
  socket.on('close', gone);
  socket.on('data', chunk => { buf = Buffer.concat([buf, chunk]);
    for (;;) { if (buf.length < 2) return; const fin = buf[0] & 128, op = buf[0] & 15; let len = buf[1] & 127, at = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); at = 4; } else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); at = 10; }
      if (buf.length < at + 4 + len) return; const mask = buf.subarray(at, at + 4), data = Buffer.from(buf.subarray(at + 4, at + 4 + len)); for (let i = 0; i < len; i++) data[i] ^= mask[i & 3]; buf = buf.subarray(at + 4 + len);
      if (op === 8) { gone(); try { socket.end(); } catch {} return; } if (op > 8) continue; parts.push(data); if (!fin) continue;
      const text = Buffer.concat(parts).toString('utf8'); parts = [];
      if (box.auto && text === box.auto.a) { try { s.send(box.auto.b); } catch {} continue; }
      if (s.readyState === 1) box.run(r => r.webSocketMessage(s, text)); } });
});
server.listen(PORT, '127.0.0.1', () => console.log(`Hosted relay code on ws://localhost:${PORT}/ws/<room>${SLEEPY ? ' (forgets after every message)' : ''}`));
