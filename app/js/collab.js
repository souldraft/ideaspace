// Ideaspace — Collaborate: a live session for one or more spaces, up to 5 people (see docs/collaborate-design.md).
// Browsers meet through a small relay: ours online (relay/worker.mjs), or one on this computer (node relay/local.mjs).
// Nothing is contacted until you start or join a session. The join link carries a random secret in its #fragment
// (never sent to a server); the key = HKDF(secret, PIN). Every message is sealed with AES-GCM before it leaves the
// page, so the relay only forwards sealed strings. Browsers connect directly (WebRTC data channel) when they can;
// until then the same sealed messages go through the relay. The host lets each person in, as an editor or a viewer.
// What is shared: the spaces the host chose (with every board inside them), nothing else. Edits travel as field
// changes per card with a Lamport clock (last writer wins per field). Everything received goes through the same
// checks as an opened file (sanitizeCard / sanitizeConn) and only into textContent. Loaded after chrome.js.
const CO_RELAY_ONLINE = 'wss://ideaspace-relay.souldraft.workers.dev/ws/'; // the online relay (the room is added at the end); '' switches it off (#12)
const CO_RELAY_DEFAULT = CO_RELAY_ONLINE || 'ws://localhost:8787/ws';
const coRelayUrl = () => localStorage.getItem('ideaspace.relay') || CO_RELAY_DEFAULT;
const coRelayHere = () => /^wss?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(coRelayUrl()); // a relay on this computer
const CO_PING = 25000; // a quiet connection is kept open, and a dead one is noticed
const CO_MAX_GUESTS = 4, CO_CHUNK = 12000, CO_MAX_CARDS = 5000, CO_MAX_WRONG = 5, CO_GRACE = 60000;
const CO_COLORS = ['#3D63C9', '#2E8B57', '#B3392F', '#8E44AD', '#C77C02'];
const CO = { s: null, dlg: null, keyAt: 0 };
const coEnc = new TextEncoder(), coDec = new TextDecoder();

/* ---------- bytes, keys, sealing ---------- */
const coB64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const coUnB64 = s => { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
const coHex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const coRand = n => coB64(crypto.getRandomValues(new Uint8Array(n)));
const coPl = (n, one, many) => `${n} ${n === 1 ? one : many}`;
async function coKeys(secret, pin) {
  const raw = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: coEnc.encode(pin), info: coEnc.encode('ideaspace-session-v1') }, raw, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const tag = coEnc.encode('ideaspace-room'), both = new Uint8Array(tag.length + secret.length); both.set(tag); both.set(secret, tag.length);
  return { key, room: coHex(await crypto.subtle.digest('SHA-256', both)) };
}
async function coSeal(m) {
  const s = CO.s, iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, s.key, coEnc.encode(JSON.stringify({ s: s.tag, c: ++s.counter, m })));
  return coB64(iv) + '.' + coB64(new Uint8Array(ct));
}
/** Open a sealed string; null if it can't be read (wrong PIN, tampered) or was seen before (replay). */
async function coOpen(str) {
  const s = CO.s; if (!s || !s.key || typeof str !== 'string' || str.length > 70000) return null;
  const dot = str.indexOf('.'); if (dot < 1) return null;
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: coUnB64(str.slice(0, dot)) }, s.key, coUnB64(str.slice(dot + 1)));
    const o = JSON.parse(coDec.decode(pt)); if (!o || typeof o.s !== 'string' || !Number.isInteger(o.c) || !o.m || typeof o.m !== 'object') return null;
    if ((s.seen.get(o.s) || 0) >= o.c) return null; s.seen.set(o.s, o.c);
    return o;
  } catch { return null; }
}

/* ---------- transport: the relay (paced), and the direct data channel ---------- */
function coWs(obj) { const s = CO.s; if (!s) return; s.wsq.push(JSON.stringify(obj)); if (!s.wsT) s.wsT = setInterval(coWsPump, 30); }
function coWsPump() { const s = CO.s; if (!s) return; if (!s.ws || s.ws.readyState !== 1) { if (s.wsq.length > 2000) s.wsq.splice(0, s.wsq.length - 2000); return; } const m = s.wsq.shift(); if (m) s.ws.send(m); if (!s.wsq.length) { clearInterval(s.wsT); s.wsT = 0; } }
function coSendRaw(to, str) { const p = CO.s.peers.get(to); if (p && p.dc && p.dc.readyState === 'open') { try { p.dc.send(str); return; } catch {} } coWs({ t: 'to', to, d: str }); }
async function coSend(to, m) {
  if (!CO.s || !to) return;
  const json = JSON.stringify(m);
  if (json.length <= CO_CHUNK) return coSendRaw(to, await coSeal(m));
  const id = uid(), n = Math.ceil(json.length / CO_CHUNK);
  for (let i = 0; i < n; i++) coSendRaw(to, await coSeal({ k: 'part', id, i, n, d: json.slice(i * CO_CHUNK, (i + 1) * CO_CHUNK) }));
}
const coGuests = () => CO.s ? [...CO.s.peers.values()].filter(p => p.state === 'in') : [];
/** To everyone in the session (the host sends to each guest; a guest sends to the host, who passes it on). */
function coBroadcast(m, except) { const s = CO.s; if (s.role === 'host') coGuests().forEach(p => { if (p.id !== except) coSend(p.id, m); }); else coSend(s.hostId, m); }

function coOpenWs(onHi, onFail) {
  const s = CO.s; let ws, said = false;
  const at = coRelayUrl(); try { ws = new WebSocket(at.endsWith('/ws/') ? at + s.roomId : at); } catch { return onFail('unreachable'); }
  s.ws = ws; let waiting = false;
  const beat = setInterval(() => { if (CO.s !== s || s.ws !== ws || ws.readyState > 1) return clearInterval(beat); if (ws.readyState !== 1 || !said) return; if (waiting) { clearInterval(beat); s.ws = null; try { ws.close(); } catch {} return coLost(); } waiting = true; try { ws.send('ping'); } catch {} }, CO_PING);
  const t = setTimeout(() => { if (!said) { said = true; onFail('unreachable'); try { ws.close(); } catch {} } }, 5000);
  ws.onopen = () => ws.send(JSON.stringify({ t: s.role === 'host' ? 'host' : 'join', room: s.roomId }));
  ws.onmessage = e => { waiting = false; let m; try { m = JSON.parse(e.data); } catch { return; }
    if (!said && m.t === 'hi') { said = true; clearTimeout(t); return onHi(m); }
    if (!said && m.t === 'err') { said = true; clearTimeout(t); return onFail(m.e); }
    if (CO.s === s && s.ws === ws) coOnRelay(m); };
  ws.onerror = () => { if (!said) { said = true; clearTimeout(t); onFail('unreachable'); } };
  ws.onclose = () => { if (CO.s === s && s.ws === ws && said && !s.ending) coLost(); };
}
function coConnect() { return new Promise((res, rej) => coOpenWs(m => { const s = CO.s; s.me = m.id; s.hostId = m.host; res(); }, e => rej(new Error(e)))); }
/** The connection to the relay dropped: keep working, show "Reconnecting…", and try again for a minute. */
function coLost() {
  const s = CO.s; if (!s || s.ending) return;
  s.ws = null; if (s.state === 'in') s.state = 'away'; s.lostAt = s.lostAt || Date.now(); coUi(); coStatus();
  clearTimeout(s.reT);
  if (Date.now() - s.lostAt > CO_GRACE) return coEnded(s.role === 'host' ? 'The connection to the relay was lost for too long. The session has ended.' : 'The connection was lost for too long. You keep your copy.');
  s.reT = setTimeout(() => coOpenWs(m => {
    if (CO.s !== s) return;
    if (s.role === 'host') { s.me = m.id; for (const p of s.peers.values()) coClosePeer(p); s.peers.clear(); s.state = 'in'; s.lostAt = 0; s.last = coSnapshot(); coStatus(); coUi(); return; } // guests come back with their token
    s.me = m.id; s.hostId = m.host || null; if (s.hostId) coRejoin();
  }, e => { if (CO.s !== s) return; if (e === 'no-room') return coEnded('The session has ended. You keep your copy.'); coLost(); }), 2000);
}
function coRejoin() {
  const s = CO.s; if (!s || !s.hostId) return;
  const old = s.peers.get(s.hostId); s.peers.forEach(coClosePeer); s.peers.clear();
  s.peers.set(s.hostId, Object.assign(old || {}, { id: s.hostId, state: 'in', name: s.hostName || 'Host', direct: false }));
  coSend(s.hostId, { k: 'rejoin', token: s.token, name: s.name });
}
function coOnRelay(m) {
  const s = CO.s; if (!s) return;
  if (m.t === 'peer' && s.role === 'host') { coNewPeer(m.id); return; }
  if (m.t === 'away' && s.role === 'guest') { s.state = s.state === 'in' ? 'away' : s.state; s.hostAway = true; s.lostAt = s.lostAt || Date.now(); coStatus(); coUi(); return; }
  if (m.t === 'back' && s.role === 'guest') { s.hostAway = false; s.hostId = m.host; coRejoin(); return; }
  if (m.t === 'gone') {
    if (m.why === 'time' || m.why === 'idle') return coEnded(m.why === 'time' ? 'Live sessions end after 4 hours. Start a new one to go on.' : 'The session ended because nothing had changed for 2 hours.');
    if (s.role === 'guest' && (m.host || m.id === s.hostId)) return coEnded('The host ended the session.');
    const p = s.peers.get(m.id); if (!p) return;
    coClosePeer(p); s.peers.delete(m.id); coKnockClose(m.id);
    if (p.state === 'in' && p.token) { // they may come back: keep their place for a minute
      const mem = s.members.get(p.token); if (mem) { mem.awayAt = Date.now(); setTimeout(() => { if (CO.s === s && mem.awayAt && Date.now() - mem.awayAt >= CO_GRACE - 50) { mem.awayAt = 0; mem.left = true; toast(`${mem.name} left the session`); coPeople(); } }, CO_GRACE); }
      coPeople(); }
    return; }
  if (m.t === 'from') {
    if (s.role === 'guest' && typeof m.d === 'string' && /^\?\d?$/.test(m.d)) return coJoinFailed('wrong', { left: m.d.length > 1 ? +m.d[1] : null });
    if (s.role === 'guest' && m.d === 'L') return coJoinFailed('locked');
    if (s.role === 'host' && !s.peers.has(m.from)) coNewPeer(m.from); // someone already in the room when the host came back
    return coOnRaw(m.from, m.d); }
  if (m.t === 'err' && m.e === 'rate') toast('Live session: too many changes at once — some may arrive late.');
}
function coNewPeer(id) {
  const s = CO.s, p = { id, state: 'new', name: '', color: '', role: 'editor', direct: false }; s.peers.set(id, p);
  p.t = setTimeout(() => { if (p.state === 'new' && CO.s === s) coWs({ t: 'kick', to: id }); }, 60000);
  return p;
}
async function coOnRaw(from, str) {
  const s = CO.s; if (!s) return;
  if (s.role === 'guest' && from !== s.hostId) return;
  const o = await coOpen(str);
  if (!o) { if (s.role === 'host') coWrongPin(from); return; }
  let m = o.m;
  if (m.k === 'part') { // a long message in pieces
    if (typeof m.id !== 'string' || !Number.isInteger(m.i) || !Number.isInteger(m.n) || m.n > 5000 || m.i < 0 || m.i >= m.n || typeof m.d !== 'string') return;
    const key = from + ':' + m.id, a = s.parts.get(key) || { n: m.n, got: 0, d: [] }; if (a.d[m.i] == null) { a.d[m.i] = m.d; a.got++; } s.parts.set(key, a);
    if (a.got < a.n) return; s.parts.delete(key); try { m = JSON.parse(a.d.join('')); } catch { return; }
  }
  coHandle(from, m, o.s);
}
/** Host: a knock we can't read means a wrong PIN. After 5, the session locks. */
function coWrongPin(from) {
  const s = CO.s, p = s.peers.get(from); if (!p || p.state !== 'new') return;
  s.wrong = (s.wrong || 0) + 1; const left = Math.max(0, CO_MAX_WRONG - s.wrong);
  if (!left && !s.locked) { s.locked = true; toast(`Session locked after ${CO_MAX_WRONG} wrong PIN tries. Unlock it in Collaborate if you expect someone.`, null, null, 9000); coUi(); }
  coWs({ t: 'to', to: from, d: s.locked ? 'L' : '?' + left });
  s.peers.delete(from); setTimeout(() => coWs({ t: 'kick', to: from }), 400);
}

/* ---------- messages ---------- */
function coHandle(from, m, tag) {
  const s = CO.s; if (!s || !m || typeof m.k !== 'string') return;
  if (s.role === 'host') {
    const p = s.peers.get(from); if (!p) return;
    if (p.state === 'new') {
      if (m.k === 'rejoin' && typeof m.token === 'string' && s.members.has(m.token) && !s.members.get(m.token).left && !s.members.get(m.token).removed) {
        const mem = s.members.get(m.token); clearTimeout(p.t); mem.awayAt = 0;
        for (const [id, q] of s.peers) if (q.token === m.token && id !== from) { coClosePeer(q); s.peers.delete(id); }
        Object.assign(p, { state: 'in', tag, token: m.token, name: mem.name, color: mem.color, role: mem.role });
        coRtc(p, true); coSend(p.id, coStateMsg('state')); coPeople(); return; }
      if (m.k !== 'knock' && m.k !== 'rejoin') return;
      p.tag = tag; p.name = String(m.name || 'Guest').slice(0, 40).trim() || 'Guest'; clearTimeout(p.t);
      if (s.locked) return coDeny(p, 'locked'); if (coGuests().length >= CO_MAX_GUESTS) return coDeny(p, 'full');
      p.state = 'knock'; return coKnockUi(p); }
    if (p.state !== 'in' || p.tag !== tag) return;
    if (m.k === 'patch') { if (p.role !== 'editor') return; m.a = String(m.a || '').slice(0, 40); coQueue(m); return coBroadcast(m, from); } // viewers can't change anything
    if (m.k === 'sel') { p.sel = typeof m.id === 'string' ? m.id : null; coDecorate(); return coBroadcast({ k: 'sel', who: from, id: p.sel }, from); }
    if (m.k === 'cur') { const c = coCurMsg(m); if (!c) return; p.cur = c; coDrawCursors(); return coBroadcast(Object.assign({ k: 'cur', who: from }, c), from); }
    if (m.k === 'signal') return coSignal(p, m);
    if (m.k === 'suggest') return clipSuggested(p, m); // #137: a clip from the browser extension, for you to accept
    if (m.k === 'bye') { coClosePeer(p); s.peers.delete(from); const mem = s.members.get(p.token); if (mem) mem.left = true; coWs({ t: 'kick', to: from }); toast(`${p.name} left the session`); return coPeople(); }
    return;
  }
  // guest: everything comes from the host
  const h = s.peers.get(s.hostId);
  if (m.k === 'deny') return coJoinFailed({ full: 'full', locked: 'locked' }[m.why] || 'turned');
  if (m.k === 'welcome') return coWelcome(m);
  if (m.k === 'state') { if (s.state === 'knocking') return; return coState(m); }
  if (m.k === 'signal') return coSignal(h, m);
  if (m.k === 'people') { (s.mine = s.mine || new Set()).add(s.me); // #131: after reconnecting you have a new id; your old one is not somebody who left
    const was = new Map((s.people || []).filter(x => !s.mine.has(x.id) && !x.away).map(x => [x.id, x])); s.people = coPeopleIn(m.list); // #79: joins and leaves, for guests too
    const now = s.people.filter(x => x.id !== s.me && !x.away);
    now.filter(x => !was.has(x.id) && !(s.people.find(y => y.away && y.name === x.name))).forEach(x => toast(`${x.name} joined${x.viewer ? ' as a viewer' : ''}`));
    [...was.values()].filter(x => !now.some(y => y.id === x.id) && !s.people.some(y => y.away && y.name === x.name)).forEach(x => toast(`${x.name} left`));
    for (const x of s.people) { const o = was.get(x.id); if (o && o.cur) x.cur = o.cur; } // keep their pointer
    const me = s.people.find(x => x.id === s.me); if (me) s.color = me.color; coUi(); coDecorate(); coDrawCursors(); return; }
  if (m.k === 'role') { s.viewer = m.role === 'viewer'; coViewerUi(); toast(s.viewer ? 'The host made you a viewer: you can look, not change.' : 'The host made you an editor: you can change things now.'); coUi(); return; }
  if (m.k === 'keep') { s.keep = m.v !== false; coUi(); return; }
  if (m.k === 'patch') { if (s.state === 'knocking') { s.early.push(m); return; } return coQueue(m); }
  if (m.k === 'sel') { const x = (s.people || []).find(y => y.id === m.who); if (x) { x.sel = typeof m.id === 'string' ? m.id : null; coDecorate(); } return; }
  if (m.k === 'cur') { const x = (s.people || []).find(y => y.id === m.who), c = coCurMsg(m); if (x && c) { x.cur = c; coDrawCursors(); } return; }
  if (m.k === 'suggested') return clipAnswered(m);
  if (m.k === 'removed') return coEnded('The host removed you from the session.');
  if (m.k === 'end') return coEnded('The host ended the session.');
}
function coPeopleIn(list) { return Array.isArray(list) ? list.slice(0, 6).filter(x => x && typeof x.id === 'string').map(x => ({ id: x.id, name: String(x.name || '').slice(0, 40), color: CO_COLORS.includes(x.color) ? x.color : CO_COLORS[0], host: !!x.host, viewer: !!x.viewer, away: !!x.away })) : []; }
function coDeny(p, why) { coSend(p.id, { k: 'deny', why }); setTimeout(() => coWs({ t: 'kick', to: p.id }), 400); CO.s.peers.delete(p.id); }
function coPeopleList() {
  const s = CO.s, list = [{ id: s.me, name: s.name, color: CO_COLORS[0], host: true, sel: s.mySel }, ...coGuests().map(p => ({ id: p.id, name: p.name, color: p.color, viewer: p.role === 'viewer', sel: p.sel }))];
  for (const mem of s.members.values()) if (mem.awayAt && !mem.left) list.push({ id: 'away-' + mem.color, name: mem.name, color: mem.color, viewer: mem.role === 'viewer', away: true });
  return list;
}
function coPeople() { const s = CO.s; if (!s) return; if (s.role === 'host') { const list = coPeopleList(); coGuests().forEach(p => coSend(p.id, { k: 'people', list })); } coUi(); coDecorate(); coDrawCursors(); coStatus(); }

/* ---------- direct connection (WebRTC data channel) ---------- */
function coIce() { return coRelayHere() ? [] : [{ urls: 'stun:stun.cloudflare.com:3478' }]; } // on this computer no STUN server is needed
/** The first direct connection after Chrome starts can hold the page for seconds (it asks the graphics card what it can do).
    Do that while people wait anyway, not at “Let in”. Nothing is contacted: no server is named and no offer is made. */
function coWarm() { if (CO.warm || !('RTCPeerConnection' in window)) return; CO.warm = true; setTimeout(() => { try { new RTCPeerConnection({ iceServers: [] }).close(); } catch {} }, 500); }
function coRtc(p, initiator) {
  if (!('RTCPeerConnection' in window)) return;
  coClosePeer(p);
  const pc = new RTCPeerConnection({ iceServers: coIce() }); p.pc = pc; p.cands = [];
  pc.onicecandidate = e => { if (e.candidate) coSend(p.id, { k: 'signal', cand: e.candidate.toJSON() }); };
  pc.onconnectionstatechange = () => { if (['failed', 'closed', 'disconnected'].includes(pc.connectionState)) { p.direct = false; coUi(); } };
  const wire = dc => { p.dc = dc; dc.onopen = () => { p.direct = true; coUi(); }; dc.onclose = () => { p.direct = false; coUi(); }; dc.onmessage = e => coOnRaw(p.id, e.data); };
  if (initiator) { wire(pc.createDataChannel('ideaspace', { ordered: true }));
    pc.createOffer().then(o => pc.setLocalDescription(o)).then(() => coSend(p.id, { k: 'signal', sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } })).catch(() => {}); }
  else pc.ondatachannel = e => wire(e.channel);
}
async function coSignal(p, m) {
  if (!p) return;
  try {
    if (m.sdp && typeof m.sdp.sdp === 'string' && ['offer', 'answer'].includes(m.sdp.type)) {
      if (m.sdp.type === 'offer' || !p.pc) coRtc(p, false); if (!p.pc) return;
      await p.pc.setRemoteDescription({ type: m.sdp.type, sdp: m.sdp.sdp.slice(0, 20000) });
      for (const c of p.cands.splice(0)) await p.pc.addIceCandidate(c).catch(() => {});
      if (m.sdp.type === 'offer') { const a = await p.pc.createAnswer(); await p.pc.setLocalDescription(a); coSend(p.id, { k: 'signal', sdp: { type: a.type, sdp: a.sdp } }); }
    } else if (m.cand && typeof m.cand === 'object') {
      const c = { candidate: String(m.cand.candidate || '').slice(0, 500), sdpMid: m.cand.sdpMid == null ? null : String(m.cand.sdpMid).slice(0, 20), sdpMLineIndex: Number.isInteger(m.cand.sdpMLineIndex) ? m.cand.sdpMLineIndex : null };
      if (!p.pc || !p.pc.remoteDescription) (p.cands = p.cands || []).push(c); else await p.pc.addIceCandidate(c).catch(() => {});
    }
  } catch {}
}
function coClosePeer(p) { if (!p) return; try { p.dc && p.dc.close(); } catch {} try { p.pc && p.pc.close(); } catch {} p.dc = p.pc = null; p.direct = false; }

/* ---------- what is shared: the chosen spaces and every board inside them ---------- */
/** Root ids of the shared spaces, as they are on this device. */
function coRoots() { const s = CO.s; if (!s) return []; return (s.role === 'host' ? s.scope : Object.values(s.map)).filter(id => spaceById(id)); }
/** Every board id that is shared (the spaces and the boards inside them, at any depth). */
function coShared() {
  const out = new Set(coRoots());
  for (const r of [...out]) for (const id of descendants(r)) if (S.cards[id] && S.cards[id].type === 'board') out.add(id);
  return out;
}
const coLive = () => !!(CO.s && (CO.s.state === 'in' || CO.s.state === 'away'));
const coToLocal = b => { const s = CO.s; return s && s.role === 'guest' && s.map[b] ? s.map[b] : b; };
const coToHost = b => { const s = CO.s; return s && s.role === 'guest' && s.rev[b] ? s.rev[b] : b; };
/** The shared cards and lines as they are now (board ids as the host has them). */
function coSnapshot() {
  const shared = coShared(), cards = new Map(), conns = new Map();
  for (const c of Object.values(S.cards)) if (shared.has(c.board) && cards.size < CO_MAX_CARDS) { const o = Object.assign({}, c, { board: coToHost(c.board) }); cards.set(c.id, { o, j: JSON.stringify(o) }); }
  for (const [k, v] of Object.entries(S.conns || {})) if (v && cards.has(v.from) && cards.has(v.to)) conns.set(k, JSON.stringify(v));
  return { cards, conns };
}
function coSnapFrom(cards, conns) { const out = { cards: new Map(), conns: new Map() }; for (const o of cards) out.cards.set(o.id, { o, j: JSON.stringify(o) }); for (const k of conns) out.conns.set(k.id, JSON.stringify(k)); return out; }
/** After each save: send what changed in the shared spaces, as field changes. Offline, changes wait and go when the connection is back. */
function collabAfterSave() {
  const s = CO.s; if (!s || !coLive()) return;
  if (s.role === 'host') coNewSpaces();
  if (s.viewer || s.state !== 'in') return; // a viewer changes nothing; while reconnecting, changes wait
  const now = coSnapshot(), cards = {}, conns = {}; let any = false;
  for (const [id, cur2] of now.cards) { const prev = s.last.cards.get(id); if (prev && prev.j === cur2.j) continue;
    const set = {}, del = [];
    for (const [f, v] of Object.entries(cur2.o)) if (!prev || JSON.stringify(prev.o[f]) !== JSON.stringify(v)) set[f] = v;
    if (prev) for (const f of Object.keys(prev.o)) if (!(f in cur2.o)) del.push(f);
    cards[id] = del.length ? { set, del } : { set }; any = true; }
  for (const id of s.last.cards.keys()) if (!now.cards.has(id)) { cards[id] = { gone: true }; any = true; }
  for (const [k, j] of now.conns) if (s.last.conns.get(k) !== j) { conns[k] = JSON.parse(j); any = true; }
  for (const k of s.last.conns.keys()) if (!now.conns.has(k)) { conns[k] = null; any = true; }
  s.last = now; if (!any) return;
  const c = ++s.clock, a = s.tag;
  for (const [id, ch] of Object.entries(cards)) { if (ch.gone) s.ver.set(id + '\0#', [c, a]); else { for (const f of Object.keys(ch.set)) s.ver.set(id + '\0' + f, [c, a]); for (const f of ch.del || []) s.ver.set(id + '\0' + f, [c, a]); } }
  for (const k of Object.keys(conns)) s.ver.set('~' + k, [c, a]);
  coBroadcast({ k: 'patch', a, c, cards, conns });
}
/** Host: a space made during the session is not shared until you say so. */
function coNewSpaces() {
  const s = CO.s;
  for (const sp of S.spaces) if (!s.knownSpaces.has(sp.id)) { s.knownSpaces.add(sp.id);
    toast(`New space “${sp.name}” is not shared.`, 'Share it', () => { if (CO.s === s && spaceById(sp.id)) coSetScope([...s.scope, sp.id], s.scopeKind === 'all' ? 'all' : 'some'); }, 9000); }
}
document.addEventListener('keydown', () => { CO.keyAt = Date.now(); }, true);
function coQueue(m) { if (m && Number.isInteger(m.c)) CO.s.clock = Math.max(CO.s.clock, m.c); /* #150: what you do from now on is newer, also while this waits */ CO.s.inbox.push(m); coApplySoon(); }
/** Apply received changes when nothing local is waiting to be saved and you are not in the middle of typing. */
function coApplySoon() {
  const s = CO.s; if (!s || !s.inbox.length) return;
  clearTimeout(s.applyT);
  if (s.state !== 'in') return; // reconnecting: the full state comes when the connection is back
  if (pressing || listOpen() || burst || saveTimer || saving || Date.now() - CO.keyAt < 1200) { s.applyT = setTimeout(coApplySoon, 400); return; }
  let changed = false;
  while (s.inbox.length) changed = coApply(s.inbox.shift()) || changed;
  if (!changed) return;
  s.last = coSnapshot();
  coRedraw(); saveNow('remote');
}
function coApply(p) {
  const s = CO.s; if (!p || !Number.isInteger(p.c) || typeof p.a !== 'string') return false;
  s.clock = Math.max(s.clock, p.c);
  const wins = key => { const v = s.ver.get(key); return !v || p.c > v[0] || (p.c === v[0] && p.a > v[1]); };
  const shared = coShared(); let changed = false;
  const cards = p.cards && typeof p.cards === 'object' ? Object.entries(p.cards).slice(0, CO_MAX_CARDS) : [];
  for (const [id, ch] of cards) {
    if (!ID_RE.test(id) || !ch || typeof ch !== 'object' || (S.cards[id] && !shared.has(S.cards[id].board))) continue; // never touch cards outside the shared spaces
    if (ch.gone) { if (wins(id + '\0#') && S.cards[id]) { s.ver.set(id + '\0#', [p.c, p.a]); delete S.cards[id]; for (const [k, v] of Object.entries(S.conns || {})) if (v.from === id || v.to === id) delete S.conns[k]; changed = true; } continue; }
    const next = S.cards[id] ? Object.assign({}, S.cards[id]) : { id }; let any = false;
    for (let [f, v] of Object.entries(ch.set && typeof ch.set === 'object' ? ch.set : {})) {
      if (f === 'id') continue;
      if (f === 'board') { v = coToLocal(String(v)); if (!shared.has(v)) continue; }
      const key = id + '\0' + f; if (wins(key)) { s.ver.set(key, [p.c, p.a]); next[f] = v; any = true; } }
    for (const f of Array.isArray(ch.del) ? ch.del.slice(0, 200) : []) { if (typeof f !== 'string' || f === 'id' || f === 'type' || f === 'board') continue; const key = id + '\0' + f; if (wins(key)) { s.ver.set(key, [p.c, p.a]); delete next[f]; any = true; } }
    if (!any || !next.board || !shared.has(next.board)) continue;
    next.id = id;
    const clean = sanitizeCard(next, true); if (!clean) continue; // the same checks as a file you open
    S.cards[id] = clean; changed = true;
    if (clean.type === 'board') shared.add(id);
  }
  const conns = p.conns && typeof p.conns === 'object' ? Object.entries(p.conns).slice(0, CO_MAX_CARDS) : [];
  for (const [k, v] of conns) {
    if (!ID_RE.test(k) || !wins('~' + k)) continue;
    if (v === null) { if (S.conns[k]) { delete S.conns[k]; changed = true; } s.ver.set('~' + k, [p.c, p.a]); continue; }
    const c = sanitizeConn(Object.assign({}, v, { id: k })); if (!c || !S.cards[c.from] || !S.cards[c.to] || !shared.has(S.cards[c.from].board) || !shared.has(S.cards[c.to].board)) continue;
    s.ver.set('~' + k, [p.c, p.a]); S.conns[k] = c; changed = true;
  }
  return changed;
}
/** Undo only undoes your own changes: a field someone else changed last keeps their value. Called by undo / redo. */
function collabGuardUndo(cur0, next) {
  const s = CO.s; if (!s || !coLive() || !next || !next.cards) return next;
  const shared = coShared(), other = k => { const v = s.ver.get(k); return !!(v && v[1] !== s.tag); };
  const ids = new Set([...Object.keys(cur0.cards), ...Object.keys(next.cards)]);
  for (const id of ids) {
    const a = cur0.cards[id], b = next.cards[id];
    if (!(a && shared.has(a.board)) && !(b && shared.has(b.board))) continue;
    if (a && b) { for (const f of new Set([...Object.keys(a), ...Object.keys(b)])) if (JSON.stringify(a[f]) !== JSON.stringify(b[f]) && other(id + '\0' + f)) { if (f in a) b[f] = a[f]; else delete b[f]; } }
    else if (a && !b) { if (Object.keys(a).some(f => other(id + '\0' + f))) next.cards[id] = a; } // someone else changed it since: keep it
    else if (!a && b && other(id + '\0#')) delete next.cards[id]; // someone else deleted it: don't bring it back
  }
  return next;
}
/** Redraw the board after received changes, keeping your selection and, if you were in a text field, your place in it. */
function coRedraw() {
  const a = document.activeElement, card = a && a.closest && a.closest('.card'), keepSel = selected, sorting = !!card && a.matches('.tbmove');
  let where = null;
  if (card && /^(TEXTAREA|INPUT)$/.test(a.tagName)) { const all = [...card.querySelectorAll('textarea, input')]; where = { id: card.dataset.id, i: all.indexOf(a), s: a.selectionStart, e: a.selectionEnd }; }
  if (coShared().has(cur) || isRoot(cur)) { selected = keepSel && S.cards[keepSel] ? keepSel : null; render(); }
  if (where) { const el = document.querySelector(`.card[data-id="${CSS.escape(where.id)}"]`), f = el && el.querySelectorAll('textarea, input')[where.i];
    if (f) { if (el.closest('#canvas')) el.classList.add('typing'); f.focus({ preventScroll: true }); try { f.setSelectionRange(Math.min(where.s, f.value.length), Math.min(where.e, f.value.length)); } catch {} } }
  if (sorting) { const n = document.querySelector('.card.sel .tbmove'); if (n) n.focus({ preventScroll: true }); }
  coDecorate(); coViewerUi();
}

/* ---------- the whole shared state: on joining, after reconnecting, and when the host changes what is shared ---------- */
function coStateMsg(kind) {
  const s = CO.s, snap = coSnapshot(), ver = [];
  for (const [k, v] of s.ver) { const id = k.split('\0')[0]; if (snap.cards.has(id) || k.startsWith('~')) ver.push([k, v[0], v[1]]); if (ver.length > 50000) break; }
  return { k: kind, spaces: coRoots().map(id => ({ id, name: spaceById(id).name })), cards: [...snap.cards.values()].map(x => x.o), conns: [...snap.conns.values()].map(j => JSON.parse(j)), ver, clock: s.clock, keep: s.keep, scopeKind: s.scopeKind };
}
/** Guest: make (or update) the local spaces that mirror the host's shared spaces; stop mirroring the ones no longer shared. */
function coMapSpaces(spaces) {
  const s = CO.s, want = new Map((Array.isArray(spaces) ? spaces : []).slice(0, 50).filter(x => x && ID_RE.test(String(x.id))).map(x => [x.id, String(x.name || 'Space').slice(0, 60)]));
  for (const [hid, name] of want) {
    if (s.map[hid] && spaceById(s.map[hid])) { spaceById(s.map[hid]).name = name + ' · live'; continue; }
    const id = 's' + uid(); S.spaces.push({ id, name: name + ' · live' }); s.map[hid] = id; s.rev[id] = hid;
  }
  for (const hid of Object.keys(s.map)) if (!want.has(hid)) coUnshare(hid);
}
/** Guest: a space is no longer shared — keep it as a normal space of yours, or remove it if the host asked. */
function coUnshare(hid) {
  const s = CO.s, lid = s.map[hid]; delete s.map[hid]; delete s.rev[lid];
  const sp = spaceById(lid); if (!sp) return;
  if (s.keep) { sp.name = sp.name.replace(/ · live$/, ''); return; }
  purge(descendants(lid)); S.spaces = S.spaces.filter(x => x.id !== lid);
  if (!S.spaces.length) S.spaces.push({ id: 'home', name: 'Space 1' });
}
function coLoadVer(m) { const s = CO.s; if (Array.isArray(m.ver)) for (const v of m.ver.slice(0, 50000)) if (Array.isArray(v) && typeof v[0] === 'string' && Number.isInteger(v[1]) && typeof v[2] === 'string') { const o = s.ver.get(v[0]); if (!o || v[1] > o[0] || (v[1] === o[0] && v[2] > o[1])) s.ver.set(v[0], [v[1], v[2]]); } s.clock = Math.max(s.clock, Number.isInteger(m.clock) ? m.clock : 0); }
/** Guest: the host's whole shared state arrives. Your own changes not yet sent (made while reconnecting) are kept
 *  and sent afterwards; everything else becomes the host's version. */
function coState(m, first) {
  const s = CO.s;
  const pending = first ? null : (() => { const now = coSnapshot(), ch = new Map(), gone = new Set();
    for (const [id, x] of now.cards) { const prev = s.last.cards.get(id); if (!prev) ch.set(id, null); else if (prev.j !== x.j) ch.set(id, new Set(Object.keys(x.o).filter(f => JSON.stringify(prev.o[f]) !== JSON.stringify(x.o[f])).concat(Object.keys(prev.o).filter(f => !(f in x.o))))); }
    for (const id of s.last.cards.keys()) if (!now.cards.has(id)) gone.add(id);
    const lines = new Set([...now.conns].filter(([k, j]) => s.last.conns.get(k) !== j).map(([k]) => k));
    return { ch, gone, lines }; })();
  s.keep = m.keep !== false; s.scopeKind = m.scopeKind || s.scopeKind;
  s.inbox.length = 0; // the state includes everything sent before it
  coMapSpaces(m.spaces);
  const shared = coShared(), cards = (Array.isArray(m.cards) ? m.cards : []).slice(0, CO_MAX_CARDS).filter(c => c && typeof c === 'object' && ID_RE.test(String(c.id)));
  const host = new Set();
  // board cards first, so cards inside new boards find their board
  cards.sort((a, b) => (b.type === 'board') - (a.type === 'board'));
  for (const c0 of cards) {
    const id = c0.id; host.add(id);
    const local = S.cards[id];
    if (local && !shared.has(local.board)) continue; // a card of yours with the same id: never overwritten
    if (pending && pending.gone.has(id)) continue;   // you deleted it while reconnecting: that goes out next
    const fields = pending && pending.ch.has(id) ? pending.ch.get(id) : null;
    if (pending && pending.ch.has(id) && fields === null) continue; // can't happen (new on both), keep yours
    const next = Object.assign({}, c0, { board: coToLocal(String(c0.board || '')) });
    if (local && fields) for (const f of fields) { if (f in local) next[f] = local[f]; else delete next[f]; }
    if (!shared.has(next.board)) continue;
    const clean = sanitizeCard(next, true); if (!clean) continue;
    S.cards[id] = clean; if (clean.type === 'board') { shared.add(id); for (const d of descendants(id)) if (S.cards[d] && S.cards[d].type === 'board') shared.add(d); }
  }
  for (const c of Object.values(S.cards)) if (shared.has(c.board) && !host.has(c.id) && !(pending && pending.ch.has(c.id))) delete S.cards[c.id]; // deleted by the host meanwhile
  for (const [k, v] of Object.entries(S.conns)) { const f = S.cards[v.from], t = S.cards[v.to]; if ((f && shared.has(f.board)) || (t && shared.has(t.board))) { if (!(pending && pending.lines.has(k))) delete S.conns[k]; } }
  for (const k of (Array.isArray(m.conns) ? m.conns : []).slice(0, CO_MAX_CARDS)) { const c = sanitizeConn(k); if (c && !S.conns[c.id] && S.cards[c.from] && S.cards[c.to] && shared.has(S.cards[c.from].board) && shared.has(S.cards[c.to].board)) S.conns[c.id] = c; }
  for (const id of Object.keys(S.conns)) { const v = S.conns[id]; if (!S.cards[v.from] || !S.cards[v.to]) delete S.conns[id]; }
  coLoadVer(m);
  s.last = coSnapFrom(cards.filter(c => S.cards[c.id] || (pending && pending.gone.has(c.id))), Array.isArray(m.conns) ? m.conns.filter(k => k && ID_RE.test(String(k.id))) : []);
  if (!first) { s.state = 'in'; s.hostAway = false; s.lostAt = 0; }
  saveNow('remote');
  if (!first) { collabAfterSave(); coRedraw(); coStatus(); coUi(); if (!coShared().has(cur) && !isRoot(cur)) openBoard(firstSpace()); }
}

/* ---------- presence: selections, pointers, and who added what ---------- */
setInterval(() => { const s = CO.s; if (!s || s.state !== 'in') return; const id = selected && S.cards[selected] && coShared().has(S.cards[selected].board) ? selected : null;
  if (id !== s.mySel) { s.mySel = id; if (s.role === 'host') coBroadcast({ k: 'sel', who: s.me, id }); else coSend(s.hostId, { k: 'sel', id }); } }, 300);
function coOthers() { const s = CO.s; if (!s) return []; return s.role === 'host' ? coGuests().map(p => ({ id: p.id, name: p.name, color: p.color, sel: p.sel, cur: p.cur })) : (s.people || []).filter(x => x.id !== s.me); }
function coDecorate() {
  document.querySelectorAll('.card.co-sel').forEach(el => { el.classList.remove('co-sel'); el.style.removeProperty('--co'); el.removeAttribute('data-co'); });
  document.querySelectorAll('.co-bydot').forEach(x => x.remove());
  const s = CO.s; if (!s || !coLive() || !coShared().has(cur)) return;
  for (const o of coOthers()) { if (!o.sel) continue; const el = document.querySelector(`.card[data-id="${CSS.escape(o.sel)}"]`); if (!el) continue;
    el.classList.add('co-sel'); el.style.setProperty('--co', o.color); el.setAttribute('data-co', o.name); }
  const names = new Map([[s.color, 'you'], ...coOthers().map(o => [o.color, o.name])]);
  if (s.role === 'host') names.set(CO_COLORS[0], 'you'); else { const hst = (s.people || []).find(x => x.host); if (hst) names.set(hst.color, hst.name); }
  for (const el of document.querySelectorAll('#canvas .card[data-id]')) { const c = S.cards[el.dataset.id]; if (!c || !c.byColor || !CO_COLORS.includes(c.byColor)) continue;
    el.append(h('span', { class: 'co-bydot', style: 'background:' + c.byColor, title: 'Added by ' + (names.get(c.byColor) || 'someone in this session'), 'aria-hidden': 'true' })); }
}
/** Cards you add during a session carry your colour (a small dot shows it while the session is live). */
const coMakeCard0 = makeCard;
makeCard = function (type, board, props) { const s = CO.s; if (s && coLive() && !s.viewer && s.color && coShared().has(board) && !(props && props.byColor)) props = Object.assign({}, props, { byColor: s.color }); return coMakeCard0(type, board, props); };
function coCurMsg(m) { const x = Number(m.x), y = Number(m.y); if (!Number.isFinite(x) || !Number.isFinite(y) || typeof m.b !== 'string' || !ID_RE.test(m.b)) return null; return { b: m.b, x: Math.max(-1e5, Math.min(1e6, x)), y: Math.max(-1e5, Math.min(1e6, y)), t: Date.now() }; }
let coCurT = 0, coCurLast = null;
document.addEventListener('pointermove', e => {
  const s = CO.s; if (!s || s.state !== 'in' || !e.target.closest || !e.target.closest('#wrap') || !coShared().has(cur)) return;
  const direct = s.role === 'host' ? coGuests().every(p => p.direct) : !!(s.peers.get(s.hostId) || {}).direct, gap = direct ? 80 : 300;
  const now = Date.now(); if (now - coCurT < gap) return; coCurT = now;
  const pt = canvasPos(e), m = { k: 'cur', b: coToHost(cur), x: Math.round(pt.x), y: Math.round(pt.y) };
  if (coCurLast && coCurLast.x === m.x && coCurLast.y === m.y && coCurLast.b === m.b) return; coCurLast = m;
  if (s.role === 'host') coBroadcast(Object.assign({ who: s.me }, m)); else coSend(s.hostId, m);
}, { passive: true });
function coDrawCursors() {
  const cv = canvas(); if (!cv) return;
  const s = CO.s, seen = new Set();
  if (s && coLive() && coShared().has(cur)) for (const o of coOthers()) {
    if (!o.cur || coToLocal(o.cur.b) !== cur || Date.now() - o.cur.t > 8000) continue;
    seen.add(o.id);
    let el = cv.querySelector(`.co-cursor[data-who="${CSS.escape(o.id)}"]`);
    if (!el) { el = h('div', { class: 'co-cursor', dataset: { who: o.id }, 'aria-hidden': 'true' }); el.innerHTML = '<svg width="18" height="20" viewBox="0 0 18 20"><path d="M1 1l15 8-6.5 1.6L6.6 18z" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>'; el.append(h('span', {})); cv.append(el); }
    el.style.setProperty('--co', o.color); el.querySelector('path').setAttribute('fill', o.color); el.lastChild.textContent = o.name;
    if (el._t !== o.cur.t) { // #79: a new position glides over about the time between updates (80 ms direct, up to 320 ms through the relay), so it never stops and starts
      if (el._t) el.style.transitionDuration = Math.max(80, Math.min(320, o.cur.t - el._t)) + 'ms';
      el._t = o.cur.t; el.style.transform = `translate(${o.cur.x}px, ${o.cur.y}px)`; }
    el.classList.toggle('idle', Date.now() - o.cur.t > 3000); // the name tag fades after 3 s without moving, and comes back when it moves
  }
  cv.querySelectorAll('.co-cursor').forEach(el => { if (!seen.has(el.dataset.who)) el.remove(); });
}
setInterval(() => { if (CO.s) coDrawCursors(); }, 1000);

/* ---------- viewers: can look, select and move around; can't change anything ---------- */
const coViewing = () => !!(CO.s && CO.s.role === 'guest' && CO.s.viewer && coLive() && coShared().has(cur));
function coViewerUi() {
  const on = coViewing(); document.body.classList.toggle('co-viewer', on);
  if (on) document.querySelectorAll('#canvas textarea, #canvas input').forEach(x => { if (!x.readOnly) { x.readOnly = true; x.dataset.coro = '1'; } });
  else document.querySelectorAll('#canvas [data-coro]').forEach(x => { x.readOnly = false; delete x.dataset.coro; }); // #131: made an editor: type at once (a locked card stays locked)
}
['pointerdown', 'dblclick', 'keydown', 'paste', 'drop', 'dragover', 'contextmenu'].forEach(type => document.addEventListener(type, e => {
  if (!coViewing() || document.body.classList.contains('toolmode')) return; // maps, outlines, pages and decks are the viewer's own
  const inCanvas = e.target.closest && e.target.closest('#wrap');
  if (!inCanvas && isTypingTarget(e.target)) return; // #131: search and other fields work as usual
  if (type === 'keydown') {
    if (e.target.closest && e.target.closest('.modal, .pop, .cobody')) return;
    const k = e.key, mod = e.ctrlKey || e.metaKey;
    const editKey = ['Delete', 'Backspace', 'Enter', 'Tab'].includes(k) || (mod && /^[zyxvdg]$/i.test(k)) || (!mod && k.length === 1 && (inCanvas || /^[nrdotfkcismp]$/i.test(k))); // #131: and no tool key
    if (editKey) { e.preventDefault(); e.stopImmediatePropagation(); }
    return; }
  if (!inCanvas && type !== 'paste') return;
  if (type === 'pointerdown') { const card = e.target.closest('.card'); if (e.target.closest('.ctb, .cnh, .rz, .cplus, .grip, .cbend')) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (card) { e.preventDefault(); e.stopImmediatePropagation(); const c = S.cards[card.dataset.id]; if (c && c.type === 'board' && e.target.closest('.tile')) return openBoard(c.id); select(card.dataset.id); } return; }
  e.preventDefault(); e.stopImmediatePropagation();
}, true));
/* #131: whatever is left that changes a board (command palette, templates, menus) says why it does nothing. */
for (const fn of ['addCard', 'addAtPoint', 'insertFrom', 'addImages', 'addChild', 'duplicateCards', 'trashCard', 'trashMany', 'groupSelection', 'arrangeCards', 'arrangeSelected', 'arrangeMap', 'useTemplate', 'useMyTemplate', 'useGroupTemplate']) {
  const was = window[fn]; if (typeof was === 'function') window[fn] = function (...a) { if (coViewing()) return void toast('You are a viewer here: you can look, not change.'); return was.apply(this, a); };
}
new MutationObserver(() => { if (coViewing()) coViewerUi(); }).observe(document.documentElement, { childList: true, subtree: true });

/* ---------- starting, joining, ending ---------- */
function coNew(role) {
  return { role, state: 'starting', peers: new Map(), seen: new Map(), parts: new Map(), counter: 0, clock: 0, ver: new Map(), inbox: [], early: [], wsq: [], tag: 'p' + coRand(9),
    name: (localStorage.getItem('ideaspace.collab.name') || '').slice(0, 40) || (role === 'host' ? 'Host' : 'Guest'), last: { cards: new Map(), conns: new Map() },
    map: {}, rev: {}, members: new Map(), knownSpaces: new Set(), scope: [], keep: true, color: role === 'host' ? CO_COLORS[0] : null };
}
/** Host: start a session. scope: space ids; kind: 'space' | 'some' | 'all'. */
async function coStart(scope, kind, keep) {
  if (CO.s) return;
  if (!(window.crypto && crypto.subtle)) return toast('Live sessions need a secure page (https or localhost).');
  scope = (scope || [curSpace]).filter(id => spaceById(id)); if (!scope.length) return;
  const s = CO.s = coNew('host');
  s.scope = scope; s.scopeKind = kind || 'space'; s.keep = keep !== false; S.spaces.forEach(sp => s.knownSpaces.add(sp.id));
  s.secret = crypto.getRandomValues(new Uint8Array(16)); s.pin = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, '0');
  Object.assign(s, await coKeys(s.secret, s.pin)); s.roomId = s.room;
  // A link to this computer (the Windows app) opens nowhere else, so with the online relay it leads to the website.
  s.link = (!coRelayHere() && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) ? shareBase() : location.origin + location.pathname) + '#join=' + coB64(s.secret);
  coUi();
  try { await coConnect(); } catch (e) { CO.s = null; coUi(); return coRelayProblem(e); }
  s.state = 'in'; s.last = coSnapshot(); coUi(); coStatus(); coWarm();
  if (!coShared().has(cur)) openBoard(scope[0]);
}
/** Host: change what is shared, during the session. Everyone gets the new state at once. */
function coSetScope(scope, kind) {
  const s = CO.s; if (!s || s.role !== 'host') return;
  collabAfterSave();
  s.scope = [...new Set(scope)].filter(id => spaceById(id)); s.scopeKind = kind || s.scopeKind;
  s.last = coSnapshot();
  coGuests().forEach(p => coSend(p.id, coStateMsg('state')));
  coUi(); coStatus(); coDecorate();
}
function coRelayProblem(e) {
  const msg = e && e.message === 'taken' ? 'That session already exists. Start a new one.' : !coRelayHere() ? CO_NO_RELAY : `Couldn’t reach the relay at ${coRelayUrl()}. For this test version, start it first: in a terminal, go to the Ideaspace folder and run  node relay/local.mjs  — then press Start again.`;
  if (CO.dlg && CO.dlg.body.isConnected) coUi(msg); else toast(msg, null, null, 9000); // once, in the dialog when it is open
}
async function coJoin(secretB64, pin, name) {
  if (CO.s) return;
  let secret; try { secret = coUnB64(secretB64); } catch { return coUi('That join link isn’t complete.'); }
  if (secret.length !== 16) return coUi('That join link isn’t complete.');
  if (!/^\d{6}$/.test(pin)) return coUi('The PIN is 6 digits.');
  const s = CO.s = coNew('guest'); s.name = String(name || '').slice(0, 40).trim() || 'Guest'; localStorage.setItem('ideaspace.collab.name', s.name);
  if (CO.dlg) { CO.dlg.pin = pin; CO.dlg.status = null; }
  Object.assign(s, await coKeys(secret, pin)); s.roomId = s.room; s.state = 'knocking'; coUi();
  try { await coConnect(); } catch (e) { CO.s = null; return coJoinFailed(e.message === 'no-room' ? 'ended' : e.message === 'full' ? 'full' : e.message === 'busy' ? 'busy' : 'unreachable'); }
  if (!s.hostId) { CO.s = null; try { s.ws.close(); } catch {} return coJoinFailed('ended'); }
  s.peers.set(s.hostId, { id: s.hostId, state: 'in', name: 'Host', direct: false });
  await coSend(s.hostId, { k: 'knock', name: s.name }); coWarm();
}
/** The join didn't work: end the attempt and show why, with what you can do next. */
function coJoinFailed(kind, extra) { if (CO.s) coShutdown(); if (CO.dlg) CO.dlg.status = Object.assign({ kind }, extra || {}); coUi(); }
/** Host: let a knocking person in — as an editor or a viewer — connect directly, then send them what is shared. */
async function coLetIn(p, role) {
  const s = CO.s; if (!s || p.state !== 'knock') return;
  if (coGuests().length >= CO_MAX_GUESTS) return coDeny(p, 'full');
  const used = new Set([CO_COLORS[0], ...coGuests().map(g => g.color), ...[...s.members.values()].filter(m => !m.left).map(m => m.color)]);
  p.state = 'in'; p.role = role === 'viewer' ? 'viewer' : 'editor'; p.color = CO_COLORS.find(c => !used.has(c)) || CO_COLORS[1]; p.token = coRand(16); coKnockClose(p.id);
  s.members.set(p.token, { name: p.name, color: p.color, role: p.role });
  coRtc(p, true);
  for (let i = 0; i < 30 && !(p.dc && p.dc.readyState === 'open'); i++) await new Promise(r => setTimeout(r, 100)); // up to 3 s for the direct link
  if (CO.s !== s || p.state !== 'in') return;
  await coSend(p.id, Object.assign(coStateMsg('welcome'), { host: s.name, role: p.role, color: p.color, token: p.token, list: coPeopleList() }));
  toast(`${p.name} joined the session${p.role === 'viewer' ? ' as a viewer' : ''}`); coPeople(); coFlash();
}
/** Guest: the shared spaces arrive and become spaces of yours (“… · live”); you go to the first one. */
function coWelcome(m) {
  const s = CO.s; if (!s || s.state !== 'knocking') return;
  const cards = Array.isArray(m.cards) ? m.cards.slice(0, CO_MAX_CARDS) : [];
  // the same cards already here means this browser is the host's own (same profile, same storage): don't mix them
  if (cards.length && cards.filter(c => c && S.cards[c.id]).length * 2 >= cards.length) {
    coSend(s.hostId, { k: 'bye' }); return setTimeout(() => coJoinFailed('same'), 300); }
  s.hostName = String(m.host || 'the host').slice(0, 40); s.viewer = m.role === 'viewer'; s.color = CO_COLORS.includes(m.color) ? m.color : CO_COLORS[1];
  s.token = typeof m.token === 'string' ? m.token.slice(0, 40) : '';
  s.people = coPeopleIn(m.list);
  coState(m, true);
  s.state = 'in';
  const first = coRoots()[0]; if (first) openBoard(first);
  for (const p of s.early.splice(0)) coQueue(p);
  toast(s.viewer ? `You’re in ${s.hostName}’s session as a viewer: you can look, not change.` : `You’re in ${s.hostName}’s session. Edits show for everyone as you make them.`);
  coUi(); coViewerUi(); coStatus(); coFlash();
  const d = CO.dlg; // #79: the PIN was right and the host let you in: a tick, then the dialog closes (after coUi, which redraws the dialog)
  if (d && d.body && d.body.isConnected) { d.body.replaceChildren(h('p', { class: 'coaccepted', role: 'status' }, h('span', { class: 'coptick', 'aria-hidden': 'true' }, '✓'), 'You’re in. Opening the board…')); setTimeout(() => { if (CO.dlg === d) d.close(); }, 700); }
  else if (d) d.close();
}
function coEnd() {
  const s = CO.s; if (!s) return;
  if (s.role === 'host') coGuests().forEach(p => coSend(p.id, { k: 'end' })); else coSend(s.hostId, { k: 'bye' });
  setTimeout(() => coShutdown(), 300);
  toast(s.role === 'host' ? 'Session ended. The link and PIN no longer work.' : s.keep ? 'You left the session. You keep your copy.' : 'You left the session. The host asked that the shared spaces are not kept, so they were removed.');
}
function coRemove(p) { const s = CO.s; coSend(p.id, { k: 'removed' }); setTimeout(() => coWs({ t: 'kick', to: p.id }), 300); coClosePeer(p); s.peers.delete(p.id); const mem = s.members.get(p.token); if (mem) mem.removed = true; toast(`${p.name} was removed from the session`); coPeople(); }
function coSetRole(p, role) { const s = CO.s; p.role = role; const mem = s.members.get(p.token); if (mem) mem.role = role; coSend(p.id, { k: 'role', role }); coPeople(); }
function coEnded(msg) {
  const s = CO.s; if (!s) return;
  const kept = s.role !== 'guest' || s.keep;
  coShutdown();
  if (CO.dlg && CO.dlg.body && CO.dlg.body.isConnected && s.state === 'knocking') return coJoinFailed('ended');
  toast(msg + (s.role === 'guest' ? (kept ? ' You keep your copy.' : ' The host asked that the shared spaces are not kept, so they were removed.') : ''), null, null, 9000);
}
function coShutdown() {
  const s = CO.s; if (!s) return; s.ending = true; CO.s = null;
  clearTimeout(s.waitT); clearTimeout(s.applyT); clearTimeout(s.reT); clearInterval(s.wsT);
  for (const p of s.peers.values()) coClosePeer(p);
  try { s.ws && s.ws.close(); } catch {}
  document.querySelectorAll('.coknock').forEach(x => x.remove());
  if (s.role === 'guest' && (s.state === 'in' || s.state === 'away')) { // the guest's copy: kept as normal spaces, or removed
    CO.s = s; for (const hid of Object.keys(s.map)) coUnshare(hid); CO.s = null;
    if (!isRoot(cur) && !(S.cards[cur] && alive(S.cards[cur]))) openBoard(firstSpace()); else if (!spaceById(curSpace)) openBoard(firstSpace());
    saveNow('remote'); render();
  }
  s.key = null; s.secret = null; s.pin = null; // the key and PIN are thrown away: the link stops working
  document.body.classList.remove('co-viewer');
  coDecorate(); coDrawCursors(); coUi(); coStatus();
}

/* ---------- status: "Reconnecting…" ---------- */
function coStatus() {
  let el = document.querySelector('#coStatus');
  const s = CO.s, away = !!(s && (s.state === 'away' || s.hostAway));
  if (!away) { if (el) el.remove(); return; }
  if (!el) { el = h('div', { id: 'coStatus', class: 'co-status', role: 'status', 'aria-live': 'polite' }); document.body.append(el); }
  el.textContent = s.hostAway && s.role === 'guest' ? 'Reconnecting… (the host’s connection dropped — your changes are kept)' : 'Reconnecting… your changes are kept and will be sent when the connection is back';
}
function coFlash() { document.body.classList.remove('co-joined'); void document.body.offsetWidth; document.body.classList.add('co-joined'); setTimeout(() => document.body.classList.remove('co-joined'), 1600); }

/* ---------- the UI: top-bar button, dialog, knock prompt ---------- */
function coKnockUi(p) {
  const s = CO.s, viewerFirst = s.scopeKind === 'all';
  const asViewer = h('button', { class: 'btn' + (viewerFirst ? ' pri' : ''), type: 'button', onclick: () => coLetIn(p, 'viewer') }, 'Let in as viewer');
  const asEditor = h('button', { class: 'btn' + (viewerFirst ? '' : ' pri'), type: 'button', onclick: () => coLetIn(p, 'editor') }, 'Let in as editor');
  const box = h('div', { class: 'coknock', role: 'alertdialog', 'aria-label': 'Someone wants to join', 'data-peer': p.id },
    h('p', {}, h('b', {}, p.name), ' wants to join.'),
    h('p', { class: 'muted' }, `They will see ${coScopeText()}. Editors can change things; viewers can only look.${s.keep ? ' They keep a copy after the session.' : ''}`),
    h('div', { class: 'mact' }, h('button', { class: 'btn', type: 'button', onclick: () => { coKnockClose(p.id); coDeny(p, 'no'); } }, 'Turn away'), asViewer, asEditor));
  document.body.append(box); (viewerFirst ? asViewer : asEditor).focus();
}
function coKnockClose(id) { document.querySelectorAll(`.coknock[data-peer="${CSS.escape(id)}"]`).forEach(x => x.remove()); }
function coScopeText() {
  const s = CO.s, n = coRoots().length;
  if (s.scopeKind === 'all') return `all ${coPl(n, 'space', 'spaces')}`;
  return n === 1 ? `the space “${(spaceById(coRoots()[0]) || {}).name || ''}”` : `${n} spaces`;
}
function coUi(error) {
  const btn = $('#collabBtn'), s = CO.s, n = s && coLive() ? (s.role === 'host' ? coGuests().length + 1 : (s.people || []).filter(x => !x.away).length) : 0;
  if (btn) { btn.classList.toggle('live', !!(s && coLive())); btn.setAttribute('aria-pressed', String(!!s)); btn.dataset.count = n > 1 ? String(n) : '';
    btn.setAttribute('aria-label', s && coLive() ? `Collaborate — live session, ${coPl(n, 'person', 'people')}` : 'Collaborate'); }
  if (CO.dlg && CO.dlg.body.isConnected && !CO.dlg.body.querySelector('.coaccepted')) coDialogBody(CO.dlg.body, error); // #79: the “You’re in” tick stays until the dialog closes
  if (typeof coLiveUi === 'function') coLiveUi();
  if (typeof clipSuggestUi === 'function') clipSuggestUi();
  coFaces();
}
/* #79: the people in the session, stacked next to Collaborate: up to 3 faces (first letter, ringed in their colour), then +N. */
function coFaces() {
  const btn = $('#collabBtn'); if (!btn) return;
  const s = CO.s, list = s && coLive() ? (s.role === 'host' ? coPeopleList() : (s.people || [])).filter(x => x.id !== s.me) : [];
  let el = document.getElementById('coFaces');
  const sig = list.map(x => x.id + x.name + x.color + (x.away ? 1 : 0)).join('|');
  if (!list.length) { if (el) el.remove(); return; }
  if (el && el.dataset.sig === sig) return;
  const fresh = !el; if (!el) { el = h('div', { id: 'coFaces', class: 'cofaces', role: 'group' }); btn.before(el); }
  const had = new Set([...el.querySelectorAll('.coface[data-who]')].map(f => f.dataset.who));
  el.dataset.sig = sig; el.setAttribute('aria-label', 'In this session: ' + list.map(x => x.name + (x.away ? ' (reconnecting)' : '')).join(', '));
  el.replaceChildren(...list.slice(0, 3).map(x => h('span', { class: 'coface' + (x.away ? ' away' : ''), 'data-who': x.id, style: `--co:${CO_COLORS.includes(x.color) ? x.color : CO_COLORS[0]}`, title: x.name + (x.viewer ? ' (viewer)' : '') + (x.away ? ' (reconnecting)' : ''), 'aria-hidden': 'true' }, (x.name || '?').trim().charAt(0).toUpperCase() || '?')),
    ...(list.length > 3 ? [h('span', { class: 'coface more', title: list.slice(3).map(x => x.name).join(', '), 'aria-hidden': 'true' }, '+' + (list.length - 3))] : []));
  if (typeof motionOK === 'function' && motionOK()) el.querySelectorAll('.coface[data-who]').forEach(f => { if (fresh || !had.has(f.dataset.who)) f.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none' }], { duration: dur(3), easing: getComputedStyle(document.documentElement).getPropertyValue('--ease-spring').trim() || 'ease-out' }); });
}
function openCollab(join) {
  const body = h('div', { class: 'cobody' });
  const close = modal('Collaborate', body);
  CO.dlg = { body, close, join, status: null, pin: '', step: null };
  coDialogBody(body);
}
/** Six boxes for the PIN: one digit each; typing moves on, Backspace goes back, a pasted 6-digit code fills them all. */
function coPinBoxes(onDone) {
  const wrap = h('div', { class: 'copinbox', role: 'group', 'aria-label': 'PIN, 6 digits' });
  const boxes = Array.from({ length: 6 }, (_, i) => h('input', { class: 'copind', inputmode: 'numeric', pattern: '[0-9]*', autocomplete: i ? 'off' : 'one-time-code', maxLength: 1, 'aria-label': `Digit ${i + 1} of 6` }));
  const value = () => boxes.map(b => b.value).join('');
  const fill = (digits, from) => { let i = from; for (const d of digits) { if (i > 5) break; boxes[i++].value = d; } boxes[Math.min(i, 5)].focus(); if (value().length === 6) onDone && onDone(value()); };
  boxes.forEach((b, i) => {
    b.addEventListener('input', () => { const d = b.value.replace(/\D/g, ''); if (d.length > 1) { b.value = ''; return fill(d, i); } b.value = d; if (d && i < 5) boxes[i + 1].focus(); if (value().length === 6) onDone && onDone(value()); });
    b.addEventListener('keydown', e => {
      if (e.key === 'Backspace' && !b.value && i > 0) { e.preventDefault(); boxes[i - 1].value = ''; boxes[i - 1].focus(); }
      else if (e.key === 'ArrowLeft' && i > 0) { e.preventDefault(); boxes[i - 1].focus(); }
      else if (e.key === 'ArrowRight' && i < 5) { e.preventDefault(); boxes[i + 1].focus(); } });
    b.addEventListener('paste', e => { const d = ((e.clipboardData || window.clipboardData).getData('text') || '').replace(/\D/g, ''); if (!d) return; e.preventDefault(); fill(d.slice(0, 6), d.length >= 6 ? 0 : i); });
    b.addEventListener('focus', () => b.select());
    wrap.append(b);
  });
  return { el: wrap, value, focus: () => (boxes.find(b => !b.value) || boxes[5]).focus(), clear: () => { boxes.forEach(b => { b.value = ''; }); boxes[0].focus(); },
    shake: () => { wrap.classList.remove('shake'); void wrap.offsetWidth; wrap.classList.add('shake'); } };
}
const CO_NO_RELAY = 'Live sessions can’t be reached right now. Check your internet connection and try again in a minute. Your boards are safe on this device.';
const CO_JOIN_TEXT = {
  wrong: 'That PIN didn’t work. Check it with the host and try again.',
  turned: 'The host didn’t let you in this time.',
  ended: 'This session has ended. Ask the host to start a new one and send you the new link.',
  full: 'The session is full (5 people at most). Try again when someone leaves.',
  locked: 'The host has locked the session, so no one new can join right now.',
  busy: 'Many people are asking to join right now. Wait a minute, then ask again.',
  unreachable: '', same: 'This browser already has these cards — it shares its storage with the host’s window. For the second person, use a private window or another browser.'
};
/** A scope picker: this space, selected spaces, or the whole workspace. */
function coScopePicker(init) {
  const st = { kind: init.kind || 'space', ids: new Set(init.ids || [curSpace]) };
  const wrap = h('div', { class: 'coscope', role: 'radiogroup', 'aria-label': 'What to share' });
  const list = h('div', { class: 'cospaces' });
  const draw = () => {
    wrap.querySelectorAll('input[type=radio]').forEach(r => { r.checked = r.value === st.kind; });
    list.hidden = st.kind !== 'some'; list.innerHTML = '';
    for (const sp of S.spaces) { const cb = h('input', { type: 'checkbox', checked: st.ids.has(sp.id), onchange: e => { e.target.checked ? st.ids.add(sp.id) : st.ids.delete(sp.id); } }); list.append(h('label', { class: 'cocheck' }, cb, sp.name)); }
  };
  const opt = (kind, label, sub) => h('label', { class: 'coopt' }, h('input', { type: 'radio', name: 'coscope', value: kind, onchange: () => { st.kind = kind; if (kind === 'some' && !st.ids.size) st.ids.add(curSpace); draw(); } }), h('span', {}, h('b', {}, label), h('small', {}, sub)));
  wrap.append(opt('space', 'This space', `“${(spaceById(curSpace) || {}).name || ''}” and every board in it`), opt('some', 'Selected spaces', 'tick the spaces to share'), list, opt('all', 'Whole workspace', `all ${coPl(S.spaces.length, 'space', 'spaces')}; people join as viewers unless you choose otherwise`));
  draw();
  return { el: wrap, get: () => ({ kind: st.kind, ids: st.kind === 'all' ? S.spaces.map(x => x.id) : st.kind === 'space' ? [curSpace] : S.spaces.map(x => x.id).filter(id => st.ids.has(id)) }) };
}
function coDialogBody(body, error) {
  const s = CO.s, d = CO.dlg; body.innerHTML = '';
  const add = (...xs) => body.append(...xs.filter(x => x != null)); // append() would write "null"
  const err = error ? h('p', { class: 'coerr', role: 'alert' }, error) : null;
  const local = coRelayHere();
  const note = h('p', { class: 'muted cosmall' }, local ? 'Test version: the relay runs on this computer (node relay/local.mjs), so everyone must be on this computer — for example two browser windows.' : 'The browsers find each other through a small online relay. It passes sealed messages on, can’t read them and keeps nothing. Sessions end after 4 hours.');
  const closeBtn = h('button', { class: 'btn', type: 'button', onclick: () => d.close() }, 'Close');
  if (!s && d && d.join) { // joining from a link
    const st = d.status;
    if (st && ['turned', 'ended', 'full', 'locked', 'same', 'busy'].includes(st.kind)) {
      const again = ['turned', 'full', 'busy'].includes(st.kind) ? h('button', { class: 'btn pri', type: 'button', onclick: () => coJoin(d.join, d.pin, localStorage.getItem('ideaspace.collab.name') || '') }, 'Ask again') : null;
      add(h('div', { class: 'cojoinstate ' + st.kind, role: 'status' }, h('b', {}, { turned: 'Not let in', ended: 'Session ended', full: 'Session full', locked: 'Session locked', same: 'Same browser', busy: 'Please wait a minute' }[st.kind]), h('p', {}, CO_JOIN_TEXT[st.kind])),
        h('div', { class: 'mact' }, closeBtn, again), note);
      if (again) setTimeout(() => again.focus(), 0); else setTimeout(() => closeBtn.focus(), 0);
      return;
    }
    const pin = coPinBoxes(v => { if (name.value.trim()) go.click(); });
    const name = h('input', { class: 'inp', maxLength: 40, value: localStorage.getItem('ideaspace.collab.name') || '', placeholder: 'How others will see you', 'aria-label': 'Your name' });
    const go = h('button', { class: 'btn pri', type: 'button', onclick: () => { const v = pin.value(); if (v.length !== 6) { pin.shake(); return pin.focus(); } coJoin(d.join, v, name.value); } }, 'Ask to join');
    name.addEventListener('keydown', e => { if (e.key === 'Enter') go.click(); });
    const wrong = st && st.kind === 'wrong' ? h('p', { class: 'coerr', role: 'alert' }, CO_JOIN_TEXT.wrong + (st.left != null ? ` ${coPl(st.left, 'try', 'tries')} left.` : '')) : null;
    const unreach = st && st.kind === 'unreachable' ? h('p', { class: 'coerr', role: 'alert' }, !local ? CO_NO_RELAY : `Couldn’t reach the relay at ${coRelayUrl()}. Start it first: in a terminal, go to the Ideaspace folder and run  node relay/local.mjs`) : null;
    add(h('p', { style: 'margin-top:0' }, 'You were invited to a live board. Enter the 6-digit PIN the host gave you.'), err, wrong, unreach,
      h('div', { class: 'dklab' }, 'PIN', pin.el), h('label', { class: 'dklab' }, 'Your name', name),
      h('div', { class: 'mact' }, h('button', { class: 'btn', type: 'button', onclick: () => { d.join = null; d.status = null; coDialogBody(body); } }, 'Cancel'), go), note);
    setTimeout(() => { if (wrong) { pin.clear(); pin.shake(); } else pin.focus(); }, 0); return;
  }
  if (!s) {
    if (d.step === 'confirm-all') { // sharing everything needs a second yes
      add(h('div', { class: 'cojoinstate locked', role: 'alert' }, h('b', {}, 'Share your whole workspace?'), h('p', {}, `Everyone you let in will see all your spaces (${S.spaces.length}). They join as viewers unless you choose “Let in as editor”.`)),
        h('div', { class: 'mact' }, h('button', { class: 'btn', type: 'button', onclick: () => { d.step = null; coDialogBody(body); } }, 'Back'),
          h('button', { class: 'btn pri', type: 'button', onclick: () => { d.step = null; coStart(S.spaces.map(x => x.id), 'all', d.keep); } }, 'Share everything')));
      return;
    }
    const name = h('input', { class: 'inp', maxLength: 40, value: localStorage.getItem('ideaspace.collab.name') || '', placeholder: 'How others will see you', 'aria-label': 'Your name' });
    name.addEventListener('change', () => localStorage.setItem('ideaspace.collab.name', name.value.trim().slice(0, 40)));
    const picker = coScopePicker({ kind: 'space' });
    const keep = h('input', { type: 'checkbox', checked: d.keep !== false, onchange: e => { d.keep = e.target.checked; } });
    const link = h('input', { class: 'inp', placeholder: 'Paste a join link', 'aria-label': 'Join link' });
    add(h('p', { style: 'margin-top:0' }, 'Work together, live. Up to 5 people, and nobody joins without your OK.'), err,
      h('label', { class: 'dklab' }, 'Your name', name),
      h('h4', { class: 'cohead' }, 'What to share'), picker.el,
      h('label', { class: 'cocheck' }, keep, 'Guests may keep a copy after the session'),
      h('div', { class: 'mact' }, h('button', { class: 'btn pri costart', type: 'button', onclick: () => {
        localStorage.setItem('ideaspace.collab.name', name.value.trim().slice(0, 40)); d.keep = keep.checked;
        const sc = picker.get(); if (!sc.ids.length) return coDialogBody(body, 'Tick at least one space to share.');
        if (sc.kind === 'all') { d.step = 'confirm-all'; return coDialogBody(body); }
        coStart(sc.ids, sc.kind, d.keep); } }, 'Start sharing')),
      h('h4', { class: 'cohead' }, 'Join a session'), h('div', { class: 'corow' }, link, h('button', { class: 'btn', type: 'button', onclick: () => { const m = /#join=([\w-]{22})/.exec(link.value); if (!m) return coDialogBody(body, 'That doesn’t look like a join link.'); d.join = m[1]; d.status = null; coDialogBody(body); } }, 'Next')),
      h('ul', { class: 'clist cosmall' }, h('li', {}, 'Encrypted on your device with the PIN; the relay only passes sealed messages along.'), h('li', {}, 'Directly between browsers when possible. Nothing is contacted until you start or join.')), note);
    return;
  }
  if (s.state === 'starting' || s.state === 'knocking') {
    add(h('p', { style: 'margin-top:0' }, s.state === 'starting' ? 'Starting the session…' : 'Waiting for the host to let you in…'), err,
      s.state === 'knocking' ? h('p', { class: 'muted' }, 'The host sees your name and chooses whether to let you in.') : null,
      h('div', { class: 'mact' }, h('button', { class: 'btn', type: 'button', onclick: () => { coShutdown(); d.status = null; coUi(); } }, 'Cancel')), note);
    return;
  }
  const people = s.role === 'host' ? coPeopleList() : (s.people || []);
  const list = h('ul', { class: 'copeople', 'aria-label': 'People in this session' }, ...people.map(x => {
    const p = s.role === 'host' ? s.peers.get(x.id) : x.host ? s.peers.get(s.hostId) : null;
    const how = x.away ? 'reconnecting…' : p ? (p.direct ? 'direct' : 'through the relay') : '';
    const role = s.role === 'host' && p && x.id !== s.me ? h('select', { class: 'corole', 'aria-label': `${x.name}: editor or viewer`, onchange: e => coSetRole(p, e.target.value) }, h('option', { value: 'editor', selected: p.role === 'editor' }, 'Editor'), h('option', { value: 'viewer', selected: p.role === 'viewer' }, 'Viewer')) : null;
    return h('li', {}, h('span', { class: 'codot', style: 'background:' + x.color, 'aria-hidden': 'true' }), h('span', { class: 'coname', style: 'color:' + x.color }, x.name),
      h('span', { class: 'cotag' }, [x.id === s.me ? 'you' : '', x.host ? 'host' : '', x.viewer && !role ? 'viewer' : ''].filter(Boolean).join(' · ')),
      how ? h('span', { class: 'cohow' }, how) : null, role,
      s.role === 'host' && p && x.id !== s.me ? h('button', { class: 'btn cormv', type: 'button', onclick: () => coRemove(p) }, 'Remove') : null); }));
  if (s.role === 'host') {
    if (d.step === 'scope' || d.step === 'scope-all') {
      const picker = d.picker || (d.picker = coScopePicker({ kind: s.scopeKind, ids: s.scope }));
      if (d.step === 'scope-all') {
        add(h('div', { class: 'cojoinstate locked', role: 'alert' }, h('b', {}, 'Share your whole workspace?'), h('p', {}, `Everyone in the session will see all your spaces (${S.spaces.length}).`)),
          h('div', { class: 'mact' }, h('button', { class: 'btn', type: 'button', onclick: () => { d.step = 'scope'; coDialogBody(body); } }, 'Back'), h('button', { class: 'btn pri', type: 'button', onclick: () => { d.step = null; d.picker = null; coSetScope(S.spaces.map(x => x.id), 'all'); } }, 'Share everything')));
        return; }
      add(h('h4', { class: 'cohead', style: 'margin-top:0' }, 'What to share'), err, picker.el,
        h('div', { class: 'mact' }, h('button', { class: 'btn', type: 'button', onclick: () => { d.step = null; d.picker = null; coDialogBody(body); } }, 'Cancel'),
          h('button', { class: 'btn pri', type: 'button', onclick: () => { const sc = picker.get(); if (!sc.ids.length) return coDialogBody(body, 'Tick at least one space to share.'); if (sc.kind === 'all' && s.scopeKind !== 'all') { d.step = 'scope-all'; return coDialogBody(body); } d.step = null; d.picker = null; coSetScope(sc.ids, sc.kind); } }, 'Apply')));
      return;
    }
    const linkIn = h('input', { class: 'inp colink', readOnly: true, value: s.link, 'aria-label': 'Join link' });
    const lock = h('input', { type: 'checkbox', checked: !!s.locked, onchange: e => { s.locked = e.target.checked; if (!s.locked) s.wrong = 0; } });
    const keep = h('input', { type: 'checkbox', checked: s.keep, onchange: e => { s.keep = e.target.checked; coGuests().forEach(p => coSend(p.id, { k: 'keep', v: s.keep })); } });
    add(h('p', { style: 'margin-top:0' }, `You’re sharing ${coScopeText()}. Send the link, and tell people the PIN another way (say it, or a different app).`), err,
      h('label', { class: 'dklab' }, 'Join link', h('div', { class: 'corow' }, linkIn, h('button', { class: 'btn', type: 'button', onclick: () => { linkIn.select(); navigator.clipboard && navigator.clipboard.writeText(s.link).then(() => toast('Link copied')).catch(() => {}); } }, 'Copy'))),
      h('div', { class: 'copin' }, h('span', {}, 'PIN'), h('b', { 'aria-label': 'PIN ' + s.pin.split('').join(' ') }, s.pin.slice(0, 3) + ' ' + s.pin.slice(3))),
      h('div', { class: 'corow coscopeline' }, h('span', {}, 'Sharing: ' + coRoots().map(id => spaceById(id).name).join(', ')), h('button', { class: 'btn', type: 'button', onclick: () => { d.step = 'scope'; coDialogBody(body); } }, 'Change')),
      h('h4', { class: 'cohead' }, `People (${people.filter(x => !x.away).length} of 5)`), list,
      h('label', { class: 'cocheck' }, lock, s.wrong >= CO_MAX_WRONG && s.locked ? `Locked after ${CO_MAX_WRONG} wrong PIN tries — untick to let people ask again` : 'Lock the session (no one new can ask to join)'),
      h('label', { class: 'cocheck' }, keep, 'Guests may keep a copy after the session'),
      h('p', { class: 'muted cosmall' }, 'Turning that off removes the shared spaces from guests’ devices when the session ends. It can’t stop someone taking a screenshot or copying text while they can see it.'),
      h('div', { class: 'mact' }, closeBtn, h('button', { class: 'btn danger coend', type: 'button', onclick: () => coEnd() }, 'End the session')), note);
  } else {
    add(h('p', { style: 'margin-top:0' }, `You’re in ${s.hostName}’s session${s.viewer ? ' as a viewer (you can look, not change)' : ''}. Shared with you: ${coRoots().map(id => spaceById(id).name).join(', ')}.`), err,
      h('p', { class: 'muted cosmall' }, s.keep ? 'You keep a copy after the session.' : 'The host asked that the shared spaces are removed from this device when the session ends.'),
      h('h4', { class: 'cohead' }, 'People'), list,
      h('div', { class: 'mact' }, closeBtn, h('button', { class: 'btn danger coend', type: 'button', onclick: () => coEnd() }, 'Leave the session')), note);
  }
}
/** A join link opened in this browser: ask for the PIN once the app has started. */
(function coFromLink() {
  const m = /^#join=([\w-]{22})$/.exec(location.hash); if (!m) return;
  history.replaceState(null, '', location.pathname + location.search); // keep the secret out of the address bar
  const wait = () => { if (typeof S === 'undefined' || !S || !document.querySelector('#collabBtn')) return setTimeout(wait, 200); setTimeout(() => openCollab(m[1]), 600); };
  wait();
})();
addEventListener('pagehide', () => { if (CO.s) coEnd(); });

/* ---------- the live indicator: a soft coral-red glow around the window and a small chip, only on a shared space ---------- */
function coLiveUi() {
  const s = CO.s, on = !!(s && coLive() && (coShared().has(cur) || coShared().has(curSpace)));
  document.body.classList.toggle('co-live', on);
  let glow = document.querySelector('#coGlow'), chip = document.querySelector('#coChip');
  const cb = document.querySelector('#collabBtn');
  if (!on) { if (glow) glow.remove(); if (chip) chip.remove(); document.body.classList.remove('co-compact'); if (cb && cb.dataset.liveTip) { cb.title = cb.dataset.liveTip; delete cb.dataset.liveTip; cb.removeAttribute('aria-label'); } return; }
  if (!glow) { glow = h('div', { id: 'coGlow', 'aria-hidden': 'true' }); document.body.append(glow); }
  if (!chip) { chip = h('button', { id: 'coChip', type: 'button', onclick: () => openCollab() }, h('span', { class: 'co-chipdot', 'aria-hidden': 'true' }), h('b', {}), h('small', {})); const logo = document.querySelector('header .tbleft .logo'); if (logo) logo.after(chip); else document.body.append(chip); } // right after the logo (#18): always visible, never over the board or a dialog // in the top bar (#18): never over the board's cards or a dialog
  const spaces = coRoots().length, people = s.role === 'host' ? coGuests().length + 1 : (s.people || []).filter(x => !x.away).length || 1;
  const main = `Live · ${coPl(spaces, 'space', 'spaces')} · ${coPl(people, 'person', 'people')}`;
  const sub = s.role === 'host' ? (spaces > 1 ? 'You’re sharing these spaces' : 'You’re sharing this space') : 'You’re in a live board';
  chip.children[1].textContent = `Live · ${people}`; chip.children[2].textContent = `${coPl(spaces, 'space', 'spaces')} · ${sub}`; // short in the bar; the whole sentence is in the tooltip
  chip.setAttribute('aria-label', `${main}. ${sub}. Open Collaborate`); chip.title = `${main} — ${sub}. Click to open Collaborate.`;
  // #18: if the top bar's left side has no room (narrow windows), the chip would slide under the tabs. Then hide it
  // and let the Collaborate button (already green with a count while live) carry the same words.
  document.body.classList.remove('co-compact');
  const left = chip.parentElement, room = left && left.matches('header .tbleft') ? left.getBoundingClientRect().right : Infinity;
  const compact = chip.getBoundingClientRect().right > room + 1;
  document.body.classList.toggle('co-compact', compact);
  if (cb) { if (!cb.dataset.liveTip) cb.dataset.liveTip = cb.title || 'Collaborate'; cb.title = compact ? `${main} — ${sub}. Open Collaborate.` : cb.dataset.liveTip; if (compact) cb.setAttribute('aria-label', `${main}. ${sub}. Open Collaborate`); else cb.removeAttribute('aria-label'); }
}
setInterval(() => { if (CO.s || document.body.classList.contains('co-live')) coLiveUi(); }, 500); // follows you between boards and spaces
