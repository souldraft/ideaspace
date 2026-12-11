// Ideaspace Collaborate — a relay that runs on this computer, for trying live sessions between two windows.
// No dependencies: Node's http and crypto, with a small WebSocket implementation (text frames only).
// Usage: node relay/local.mjs [port]   (default 8787; the app connects to ws://localhost:8787/ws)
// Only pages served from localhost / 127.0.0.1 may connect. Set RELAY_TAP=<file> to write every message the relay
// sees to a file (tests use it to check that nothing readable passes through).
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { Relay } from './room.mjs';

const PORT = Number(process.argv[2] || process.env.PORT || 8787);
const TAP = process.env.RELAY_TAP ? fs.createWriteStream(process.env.RELAY_TAP, { flags: 'a' }) : null;
const relay = new Relay({ tap: TAP ? (dir, text) => TAP.write(dir + ' ' + text + '\n') : null });
const LOCAL_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
const MAX_FRAME = 1 << 20;

const server = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/plain' }); res.end('Ideaspace relay (local). Rooms: ' + relay.rooms.size + '\n'); });
server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'], origin = req.headers.origin || '';
  if (req.url !== '/ws' || !key || (req.headers.upgrade || '').toLowerCase() !== 'websocket' || !LOCAL_ORIGIN.test(origin)) { socket.end('HTTP/1.1 403 Forbidden\r\n\r\n'); return; }
  const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  socket.setNoDelay(true);
  let open = true;
  const send = text => { if (!open) return; const p = Buffer.from(text, 'utf8'); socket.write(Buffer.concat([frameHead(0x1, p.length), p])); };
  const close = () => { if (!open) return; open = false; try { socket.write(frameHead(0x8, 0)); socket.end(); } catch {} };
  const conn = relay.connect(send, close);
  let buf = Buffer.alloc(0), parts = [];
  socket.on('data', chunk => {
    buf = Buffer.concat([buf, chunk]);
    for (;;) {
      if (buf.length < 2) return;
      const fin = buf[0] & 0x80, op = buf[0] & 0x0f, masked = buf[1] & 0x80; let len = buf[1] & 0x7f, at = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); at = 4; }
      else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); at = 10; }
      if (!masked || len > MAX_FRAME) { close(); socket.destroy(); return; } // browsers always mask
      if (buf.length < at + 4 + len) return;
      const mask = buf.subarray(at, at + 4), data = Buffer.from(buf.subarray(at + 4, at + 4 + len));
      for (let i = 0; i < data.length; i++) data[i] ^= mask[i & 3];
      buf = buf.subarray(at + 4 + len);
      if (op === 0x8) { relay.drop(conn); close(); return; }
      if (op === 0x9) { socket.write(Buffer.concat([frameHead(0xA, data.length), data])); continue; }
      if (op === 0x1 || op === 0x0) { parts.push(data); if (parts.reduce((n, b) => n + b.length, 0) > MAX_FRAME) { close(); return; }
        if (fin) { const text = Buffer.concat(parts).toString('utf8'); parts = []; relay.message(conn, text); } }
    }
  });
  const gone = () => { if (open) open = false; relay.drop(conn); };
  socket.on('close', gone); socket.on('error', gone);
});
function frameHead(op, len) {
  if (len < 126) return Buffer.from([0x80 | op, len]);
  if (len < 65536) { const b = Buffer.alloc(4); b[0] = 0x80 | op; b[1] = 126; b.writeUInt16BE(len, 2); return b; }
  const b = Buffer.alloc(10); b[0] = 0x80 | op; b[1] = 127; b.writeBigUInt64BE(BigInt(len), 2); return b;
}
setInterval(() => relay.sweep(), 60000).unref();
server.listen(PORT, '127.0.0.1', () => console.log(`Ideaspace relay (local) on ws://localhost:${PORT}/ws — only pages on this computer can connect.`));
