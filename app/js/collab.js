// Ideaspace — Collaborate: a live session for one board, up to 5 people (see docs/collaborate-design.md).
// This step uses a relay that runs on this computer (node relay/local.mjs), so both windows must be on this
// computer; nothing is contacted until you start or join a session. The join link carries a random secret in its
// #fragment (never sent to a server); the key = HKDF(secret, PIN). Every message is sealed with AES-GCM before it
// leaves the page, so the relay only forwards sealed strings. Browsers connect directly (WebRTC data channel) as
// soon as they can; until then the same sealed messages go through the relay. The host lets each person in.
// Edits travel as field changes per card with a Lamport clock (last writer wins per field). Everything received
// goes through the same checks as an imported file (sanitizeCard / sanitizeConn) and only into textContent.
// Loaded as a classic script after chrome.js.
const CO_RELAY_DEFAULT = 'ws://localhost:8787/ws';
const coRelayUrl = () => localStorage.getItem('ideaspace.relay') || CO_RELAY_DEFAULT;
const CO_MAX_GUESTS = 4, CO_CHUNK = 12000, CO_MAX_CARDS = 5000;
const CO_COLORS = ['#3D63C9', '#2E8B57', '#B3392F', '#8E44AD', '#C77C02'];
const CO = { s: null, dlg: null, keyAt: 0 };
const coEnc = new TextEncoder(), coDec = new TextDecoder();

/* ---------- bytes, keys, sealing ---------- */
const coB64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const coUnB64 = s => { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
const coHex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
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
  const s = CO.s; if (!s || typeof str !== 'string' || str.length > 70000) return null;
  const dot = str.indexOf('.'); if (dot < 1) return null;
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: coUnB64(str.slice(0, dot)) }, s.key, coUnB64(str.slice(dot + 1)));
    const o = JSON.parse(coDec.decode(pt)); if (!o || typeof o.s !== 'string' || !Number.isInteger(o.c) || !o.m || typeof o.m !== 'object') return null;
    if ((s.seen.get(o.s) || 0) >= o.c) return null; s.seen.set(o.s, o.c);
    return o;
  } catch { return null; }
}

/* ---------- transport: the relay (paced), and the direct data channel ---------- */
function coWs(obj) { const s = CO.s; if (!s || !s.ws) return; s.wsq.push(JSON.stringify(obj)); if (!s.wsT) s.wsT = setInterval(coWsPump, 30); }
function coWsPump() { const s = CO.s; if (!s || !s.ws || s.ws.readyState !== 1) return; const m = s.wsq.shift(); if (m) s.ws.send(m); if (!s.wsq.length) { clearInterval(s.wsT); s.wsT = 0; } }
function coSendRaw(to, str) { const p = CO.s.peers.get(to); if (p && p.dc && p.dc.readyState === 'open') { try { p.dc.send(str); return; } catch {} } coWs({ t: 'to', to, d: str }); }
async function coSend(to, m) {
  const json = JSON.stringify(m);
  if (json.length <= CO_CHUNK) return coSendRaw(to, await coSeal(m));
  const id = uid(), n = Math.ceil(json.length / CO_CHUNK);
  for (let i = 0; i < n; i++) coSendRaw(to, await coSeal({ k: 'part', id, i, n, d: json.slice(i * CO_CHUNK, (i + 1) * CO_CHUNK) }));
}
const coGuests = () => [...CO.s.peers.values()].filter(p => p.state === 'in');
/** To everyone in the session (the host sends to each guest; a guest sends to the host, who passes it on). */
function coBroadcast(m, except) { const s = CO.s; if (s.role === 'host') coGuests().forEach(p => { if (p.id !== except) coSend(p.id, m); }); else coSend(s.hostId, m); }

function coConnect(role) {
  return new Promise((res, rej) => {
    const s = CO.s; let ws;
    try { ws = new WebSocket(coRelayUrl()); } catch (e) { return rej(new Error('unreachable')); }
    s.ws = ws; const t = setTimeout(() => rej(new Error('unreachable')), 5000);
    ws.onopen = () => ws.send(JSON.stringify({ t: role, room: s.roomId }));
    ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'hi' && !s.me) { clearTimeout(t); s.me = m.id; s.hostId = m.host; return res(); }
      if (m.t === 'err' && !s.me) { clearTimeout(t); return rej(new Error(m.e)); }
      coOnRelay(m); };
    ws.onerror = () => { clearTimeout(t); rej(new Error('unreachable')); };
    ws.onclose = () => { if (CO.s === s && s.me) coEnded(s.role === 'host' ? 'The connection to the relay was lost. The session has ended.' : 'The session has ended.'); };
  });
}
function coOnRelay(m) {
  const s = CO.s; if (!s) return;
  if (m.t === 'peer' && s.role === 'host') { const p = { id: m.id, state: 'new', name: '', color: '', direct: false }; s.peers.set(m.id, p); p.t = setTimeout(() => { if (p.state === 'new') coWs({ t: 'kick', to: m.id }); }, 60000); return; }
  if (m.t === 'gone') { if (s.role === 'guest' && (m.host || m.id === s.hostId)) return coEnded('The host ended the session. You keep your copy of the board.');
    const p = s.peers.get(m.id); if (p) { coClosePeer(p); s.peers.delete(m.id); coKnockClose(m.id); if (p.state === 'in') { toast(`${p.name} left the session`); coPeople(); } } return; }
  if (m.t === 'from') { if (s.role === 'guest' && m.d === '?') return coJoinFailed('The PIN doesn’t match. Check it with the host and try again.'); return coOnRaw(m.from, m.d); }
  if (m.t === 'err' && m.e === 'rate') toast('Live session: too many changes at once — some may arrive late.');
}
async function coOnRaw(from, str) {
  const s = CO.s; if (!s) return;
  if (s.role === 'guest' && from !== s.hostId) return;
  const o = await coOpen(str);
  if (!o) { if (s.role === 'host') { const p = s.peers.get(from); if (p && p.state === 'new') coWs({ t: 'to', to: from, d: '?' }); } return; } // a knock we can't read: wrong PIN
  let m = o.m;
  if (m.k === 'part') { // a long message in pieces
    if (typeof m.id !== 'string' || !Number.isInteger(m.i) || !Number.isInteger(m.n) || m.n > 5000 || m.i < 0 || m.i >= m.n || typeof m.d !== 'string') return;
    const key = from + ':' + m.id, a = s.parts.get(key) || { n: m.n, got: 0, d: [] }; if (a.d[m.i] == null) { a.d[m.i] = m.d; a.got++; } s.parts.set(key, a);
    if (a.got < a.n) return; s.parts.delete(key); try { m = JSON.parse(a.d.join('')); } catch { return; }
  }
  coHandle(from, m, o.s);
}

/* ---------- messages ---------- */
function coHandle(from, m, tag) {
  const s = CO.s; if (!s || !m || typeof m.k !== 'string') return;
  if (s.role === 'host') {
    const p = s.peers.get(from); if (!p) return;
    if (p.state === 'new') { if (m.k !== 'knock') return; p.tag = tag; p.name = String(m.name || 'Guest').slice(0, 40).trim() || 'Guest'; clearTimeout(p.t);
      if (s.locked) return coDeny(p, 'locked'); if (coGuests().length >= CO_MAX_GUESTS) return coDeny(p, 'full');
      p.state = 'knock'; return coKnockUi(p); }
    if (p.state !== 'in' || p.tag !== tag) return;
    if (m.k === 'patch') { coQueue(m); return coBroadcast(m, from); }   // apply here and pass it on
    if (m.k === 'sel') { p.sel = typeof m.id === 'string' ? m.id : null; coDecorate(); return coBroadcast({ k: 'sel', who: from, id: p.sel }, from); }
    if (m.k === 'signal') return coSignal(p, m);
    if (m.k === 'bye') { coClosePeer(p); s.peers.delete(from); coWs({ t: 'kick', to: from }); toast(`${p.name} left the session`); return coPeople(); }
    return;
  }
  // guest: everything comes from the host
  const h = s.peers.get(s.hostId);
  if (m.k === 'deny') return coJoinFailed({ full: 'The session is full (5 people at most).', locked: 'The host has locked the session.' }[m.why] || 'The host didn’t let you in.');
  if (m.k === 'welcome') return coWelcome(m);
  if (m.k === 'signal') return coSignal(h, m);
  if (m.k === 'people') { s.people = Array.isArray(m.list) ? m.list.slice(0, 6).filter(x => x && typeof x.id === 'string').map(x => ({ id: x.id, name: String(x.name || '').slice(0, 40), color: CO_COLORS.includes(x.color) ? x.color : CO_COLORS[0], host: !!x.host })) : []; coUi(); return coDecorate(); }
  if (m.k === 'patch') { if (s.state !== 'in') { s.early.push(m); return; } return coQueue(m); }
  if (m.k === 'sel') { const x = (s.people || []).find(y => y.id === m.who); if (x) { x.sel = typeof m.id === 'string' ? m.id : null; coDecorate(); } return; }
  if (m.k === 'removed') return coEnded('The host removed you from the session. You keep your copy of the board.');
  if (m.k === 'end') return coEnded('The host ended the session. You keep your copy of the board.');
}
function coDeny(p, why) { coSend(p.id, { k: 'deny', why }); setTimeout(() => coWs({ t: 'kick', to: p.id }), 400); CO.s.peers.delete(p.id); }
function coPeopleList() { const s = CO.s; return [{ id: s.me, name: s.name, color: CO_COLORS[0], host: true, sel: s.mySel }, ...coGuests().map(p => ({ id: p.id, name: p.name, color: p.color, sel: p.sel }))]; }
function coPeople() { if (CO.s.role === 'host') { const list = coPeopleList(); coGuests().forEach(p => coSend(p.id, { k: 'people', list })); } coUi(); coDecorate(); }

/* ---------- direct connection (WebRTC data channel) ---------- */
function coIce() { return /^wss?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(coRelayUrl()) ? [] : [{ urls: 'stun:stun.cloudflare.com:3478' }]; } // on this computer no STUN server is needed
function coRtc(p, initiator) {
  if (!('RTCPeerConnection' in window)) return;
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
      if (!p.pc) coRtc(p, false); if (!p.pc) return;
      await p.pc.setRemoteDescription({ type: m.sdp.type, sdp: m.sdp.sdp.slice(0, 20000) });
      for (const c of p.cands.splice(0)) await p.pc.addIceCandidate(c).catch(() => {});
      if (m.sdp.type === 'offer') { const a = await p.pc.createAnswer(); await p.pc.setLocalDescription(a); coSend(p.id, { k: 'signal', sdp: { type: a.type, sdp: a.sdp } }); }
    } else if (m.cand && typeof m.cand === 'object') {
      const c = { candidate: String(m.cand.candidate || '').slice(0, 500), sdpMid: m.cand.sdpMid == null ? null : String(m.cand.sdpMid).slice(0, 20), sdpMLineIndex: Number.isInteger(m.cand.sdpMLineIndex) ? m.cand.sdpMLineIndex : null };
      if (!p.pc || !p.pc.remoteDescription) (p.cands = p.cands || []).push(c); else await p.pc.addIceCandidate(c).catch(() => {});
    }
  } catch {}
}
function coClosePeer(p) { try { p.dc && p.dc.close(); } catch {} try { p.pc && p.pc.close(); } catch {} p.dc = p.pc = null; p.direct = false; }

/* ---------- the shared board: snapshot, changes out, changes in ---------- */
/** The shared board's cards and lines as they are now (each card without its board field). */
function coSnapshot() {
  const s = CO.s, cards = new Map(), conns = new Map();
  for (const c of Object.values(S.cards)) if (c.board === s.board && cards.size < CO_MAX_CARDS) { const { board, ...o } = c; cards.set(c.id, { o, j: JSON.stringify(o) }); }
  for (const [k, v] of Object.entries(S.conns || {})) if (v && cards.has(v.from) && cards.has(v.to)) conns.set(k, JSON.stringify(v));
  return { cards, conns };
}
/** After each save: send what changed on the shared board, as field changes. */
function collabAfterSave() {
  const s = CO.s; if (!s || s.state !== 'in') return;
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
  const c = ++s.clock, a = s.me;
  for (const [id, ch] of Object.entries(cards)) { if (ch.gone) s.ver.set(id + '\0#', [c, a]); else { for (const f of Object.keys(ch.set)) s.ver.set(id + '\0' + f, [c, a]); for (const f of ch.del || []) s.ver.set(id + '\0' + f, [c, a]); } }
  for (const k of Object.keys(conns)) s.ver.set('~' + k, [c, a]);
  coBroadcast({ k: 'patch', a, c, cards, conns });
}
document.addEventListener('keydown', () => { CO.keyAt = Date.now(); }, true);
function coQueue(m) { CO.s.inbox.push(m); coApplySoon(); }
/** Apply received changes when nothing local is waiting to be saved and you are not in the middle of typing. */
function coApplySoon() {
  const s = CO.s; if (!s || !s.inbox.length) return;
  clearTimeout(s.applyT);
  if (burst || saveTimer || saving || Date.now() - CO.keyAt < 1200) { s.applyT = setTimeout(coApplySoon, 400); return; }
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
  let changed = false;
  const cards = p.cards && typeof p.cards === 'object' ? Object.entries(p.cards).slice(0, CO_MAX_CARDS) : [];
  for (const [id, ch] of cards) {
    if (!ID_RE.test(id) || !ch || typeof ch !== 'object' || (S.cards[id] && S.cards[id].board !== s.board)) continue; // never touch cards on other boards
    if (ch.gone) { if (wins(id + '\0#') && S.cards[id]) { s.ver.set(id + '\0#', [p.c, p.a]); delete S.cards[id]; for (const [k, v] of Object.entries(S.conns || {})) if (v.from === id || v.to === id) delete S.conns[k]; changed = true; } continue; }
    const next = S.cards[id] ? Object.assign({}, S.cards[id]) : { id }; let any = false;
    for (const [f, v] of Object.entries(ch.set && typeof ch.set === 'object' ? ch.set : {})) { if (f === 'id' || f === 'board') continue; const key = id + '\0' + f; if (wins(key)) { s.ver.set(key, [p.c, p.a]); next[f] = v; any = true; } }
    for (const f of Array.isArray(ch.del) ? ch.del.slice(0, 200) : []) { if (typeof f !== 'string' || f === 'id' || f === 'type' || f === 'board') continue; const key = id + '\0' + f; if (wins(key)) { s.ver.set(key, [p.c, p.a]); delete next[f]; any = true; } }
    if (!any) continue;
    next.id = id; next.board = s.board;
    const clean = sanitizeCard(next, true); if (!clean) continue; // the same checks as a file you open
    S.cards[id] = clean; changed = true;
  }
  const conns = p.conns && typeof p.conns === 'object' ? Object.entries(p.conns).slice(0, CO_MAX_CARDS) : [];
  for (const [k, v] of conns) {
    if (!ID_RE.test(k) || !wins('~' + k)) continue;
    if (v === null) { if (S.conns[k]) { delete S.conns[k]; changed = true; } s.ver.set('~' + k, [p.c, p.a]); continue; }
    const c = sanitizeConn(Object.assign({}, v, { id: k })); if (!c || !S.cards[c.from] || !S.cards[c.to] || S.cards[c.from].board !== s.board || S.cards[c.to].board !== s.board) continue;
    s.ver.set('~' + k, [p.c, p.a]); S.conns[k] = c; changed = true;
  }
  return changed;
}
/** Redraw the board after received changes, keeping your selection and, if you were in a text field, your place in it. */
function coRedraw() {
  const a = document.activeElement, card = a && a.closest && a.closest('.card'), keepSel = selected;
  let where = null;
  if (card && /^(TEXTAREA|INPUT)$/.test(a.tagName)) { const all = [...card.querySelectorAll('textarea, input')]; where = { id: card.dataset.id, i: all.indexOf(a), s: a.selectionStart, e: a.selectionEnd }; }
  if (cur === CO.s.board) { selected = keepSel && S.cards[keepSel] ? keepSel : null; render(); } // render draws the selection and its bar
  if (where) { const el = document.querySelector(`.card[data-id="${CSS.escape(where.id)}"]`), f = el && el.querySelectorAll('textarea, input')[where.i];
    if (f) { f.focus({ preventScroll: true }); try { f.setSelectionRange(Math.min(where.s, f.value.length), Math.min(where.e, f.value.length)); } catch {} } }
  coDecorate();
}

/* ---------- presence: who has which card selected ---------- */
setInterval(() => { const s = CO.s; if (!s || s.state !== 'in') return; const id = selected && S.cards[selected] && S.cards[selected].board === s.board ? selected : null;
  if (id !== s.mySel) { s.mySel = id; if (s.role === 'host') coBroadcast({ k: 'sel', who: s.me, id }); else coSend(s.hostId, { k: 'sel', id }); } coDecorate(); }, 300);
function coDecorate() {
  document.querySelectorAll('.card.co-sel').forEach(el => { el.classList.remove('co-sel'); el.style.removeProperty('--co'); el.removeAttribute('data-co'); });
  const s = CO.s; if (!s || s.state !== 'in' || cur !== s.board) return;
  const others = s.role === 'host' ? coGuests().map(p => ({ name: p.name, color: p.color, sel: p.sel })) : (s.people || []).filter(x => x.id !== s.me);
  for (const o of others) { if (!o.sel) continue; const el = document.querySelector(`.card[data-id="${CSS.escape(o.sel)}"]`); if (!el) continue;
    el.classList.add('co-sel'); el.style.setProperty('--co', o.color); el.setAttribute('data-co', o.name); }
}

/* ---------- starting, joining, ending ---------- */
function coNew(role) {
  return { role, state: 'starting', peers: new Map(), seen: new Map(), parts: new Map(), counter: 0, clock: 0, ver: new Map(), inbox: [], early: [], wsq: [], tag: 'p' + coB64(crypto.getRandomValues(new Uint8Array(9))),
    name: (localStorage.getItem('ideaspace.collab.name') || '').slice(0, 40) || (role === 'host' ? 'Host' : 'Guest'), last: { cards: new Map(), conns: new Map() } };
}
async function coStart() {
  if (CO.s) return;
  if (!(window.crypto && crypto.subtle)) return toast('Live sessions need a secure page (https or localhost).');
  if (!S.cards[cur] && !isRoot(cur)) return;
  const s = CO.s = coNew('host');
  s.secret = crypto.getRandomValues(new Uint8Array(16)); s.pin = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, '0');
  s.board = cur; s.title = boardTitle(cur);
  Object.assign(s, await coKeys(s.secret, s.pin)); s.roomId = s.room;
  s.link = location.origin + location.pathname + '#join=' + coB64(s.secret);
  coUi();
  try { await coConnect('host'); } catch (e) { CO.s = null; coUi(); return coRelayProblem(e); }
  s.state = 'in'; s.last = coSnapshot(); coUi();
}
function coRelayProblem(e) {
  const msg = e && e.message === 'taken' ? 'That session already exists. Start a new one.' : `Couldn’t reach the relay at ${coRelayUrl()}. For this test version, start it first: in a terminal, go to the Ideaspace folder and run  node relay/local.mjs  — then press Start again.`;
  if (CO.dlg && CO.dlg.body.isConnected) coUi(msg); else toast(msg, null, null, 9000); // once, in the dialog when it is open
}
async function coJoin(secretB64, pin, name) {
  if (CO.s) return;
  let secret; try { secret = coUnB64(secretB64); } catch { return coUi('That join link isn’t complete.'); }
  if (secret.length !== 16) return coUi('That join link isn’t complete.');
  if (!/^\d{6}$/.test(pin)) return coUi('The PIN is 6 digits.');
  const s = CO.s = coNew('guest'); s.name = name.slice(0, 40).trim() || 'Guest'; localStorage.setItem('ideaspace.collab.name', s.name);
  Object.assign(s, await coKeys(secret, pin)); s.roomId = s.room; s.state = 'knocking'; coUi();
  try { await coConnect('join'); } catch (e) { CO.s = null; return coUi(e.message === 'no-room' ? 'That session isn’t running any more. Ask the host for a new link.' : e.message === 'full' ? 'The session is full.' : `Couldn’t reach the relay at ${coRelayUrl()}. Start it first: in a terminal, go to the Ideaspace folder and run  node relay/local.mjs`); }
  s.peers.set(s.hostId, { id: s.hostId, state: 'in', name: 'Host', direct: false });
  await coSend(s.hostId, { k: 'knock', name: s.name });
  s.waitT = setTimeout(() => { if (CO.s === s && s.state === 'knocking') coUi(); }, 30000);
}
function coJoinFailed(msg) { const s = CO.s; if (!s) return; coShutdown(); coUi(msg); }
/** Host: let a knocking person in — connect directly, then send them the board. */
async function coLetIn(p) {
  const s = CO.s; if (!s || p.state !== 'knock') return;
  if (coGuests().length >= CO_MAX_GUESTS) return coDeny(p, 'full');
  p.state = 'in'; p.color = CO_COLORS[1 + (coGuests().length - 1) % (CO_COLORS.length - 1)]; coKnockClose(p.id);
  coRtc(p, true);
  for (let i = 0; i < 30 && !(p.dc && p.dc.readyState === 'open'); i++) await new Promise(r => setTimeout(r, 100)); // up to 3 s for the direct link
  if (CO.s !== s || p.state !== 'in') return;
  const snap = coSnapshot();
  await coSend(p.id, { k: 'welcome', title: s.title, host: s.name, clock: s.clock, cards: [...snap.cards.values()].map(x => x.o), conns: [...snap.conns.values()].map(j => JSON.parse(j)), list: coPeopleList() });
  toast(`${p.name} joined the session`); coPeople();
}
/** Guest: the board arrives. It becomes a board of yours (a card on the board you are on), and you go into it. */
function coWelcome(m) {
  const s = CO.s; if (!s || s.state !== 'knocking') return;
  clearTimeout(s.waitT);
  const cards = Array.isArray(m.cards) ? m.cards.slice(0, CO_MAX_CARDS) : [];
  // the same cards already here means this browser is the host's own (same profile, same storage): don't mix them
  if (cards.length && cards.filter(c => c && S.cards[c.id]).length * 2 >= cards.length) {
    coSend(s.hostId, { k: 'bye' }); return setTimeout(() => coJoinFailed('This browser already has these cards — it shares its storage with the host’s window. For the second person, use a private window or another browser.'), 300); }
  const L = uid(), here = isRoot(cur) || (S.cards[cur] && S.cards[cur].type === 'board') ? cur : firstSpace(), at = viewCenter();
  S.cards[L] = { id: L, type: 'board', board: here, x: Math.round(at.x), y: Math.round(at.y), w: 200, title: String(m.title || 'Shared board').slice(0, 120) + ' · live', icon: '🤝', color: '#cfe3fa', z: 1, created: Date.now() };
  s.board = L; s.title = String(m.title || '').slice(0, 120); s.hostName = String(m.host || 'the host').slice(0, 40);
  for (const c of cards) { if (!c || typeof c !== 'object' || !ID_RE.test(String(c.id)) || S.cards[c.id]) continue; /* never overwrite a card of yours */ const clean = sanitizeCard(Object.assign({}, c, { board: L }), true); if (clean) S.cards[clean.id] = clean; }
  for (const k of Array.isArray(m.conns) ? m.conns.slice(0, CO_MAX_CARDS) : []) { const c = sanitizeConn(k); if (c && S.cards[c.from] && S.cards[c.to] && S.cards[c.from].board === L && S.cards[c.to].board === L) S.conns[c.id] = c; }
  s.clock = Number.isInteger(m.clock) ? m.clock : 0;
  for (const c of cards) if (c && ID_RE.test(String(c.id))) for (const f of Object.keys(c)) s.ver.set(c.id + '\0' + f, [s.clock, s.hostId]);
  s.people = []; coHandle(s.hostId, { k: 'people', list: m.list });
  s.state = 'in'; s.last = coSnapshot();
  saveNow('remote'); openBoard(L);
  for (const p of s.early.splice(0)) coQueue(p);
  toast(`You’re in ${s.hostName}’s session. Edits show for everyone as you make them.`);
  if (CO.dlg) CO.dlg.close();
  coUi();
}
function coEnd() { const s = CO.s; if (!s) return; if (s.role === 'host') coGuests().forEach(p => coSend(p.id, { k: 'end' })); else coSend(s.hostId, { k: 'bye' }); setTimeout(() => coShutdown(), 300); toast(s.role === 'host' ? 'Session ended' : 'You left the session. You keep your copy of the board.'); }
function coRemove(p) { coSend(p.id, { k: 'removed' }); setTimeout(() => coWs({ t: 'kick', to: p.id }), 300); coClosePeer(p); CO.s.peers.delete(p.id); toast(`${p.name} was removed from the session`); coPeople(); }
function coEnded(msg) { if (!CO.s) return; coShutdown(); toast(msg, null, null, 9000); }
function coShutdown() {
  const s = CO.s; if (!s) return; CO.s = null;
  clearTimeout(s.waitT); clearTimeout(s.applyT); clearInterval(s.wsT);
  for (const p of s.peers.values()) coClosePeer(p);
  try { s.ws && s.ws.close(); } catch {}
  document.querySelectorAll('.coknock').forEach(x => x.remove());
  s.key = null; s.secret = null; // the key is thrown away
  coDecorate(); coUi();
}

/* ---------- the UI: top-bar button, dialog, knock prompt ---------- */
function coKnockUi(p) {
  const box = h('div', { class: 'coknock', role: 'alertdialog', 'aria-label': 'Someone wants to join', 'data-peer': p.id },
    h('p', {}, h('b', {}, p.name), ' wants to join this board.'), h('p', { class: 'muted' }, 'They will see and edit this board, and keep a copy after the session.'),
    h('div', { class: 'mact' }, h('button', { class: 'btn', type: 'button', onclick: () => { coKnockClose(p.id); coDeny(p, 'no'); } }, 'Turn away'),
      h('button', { class: 'btn pri', type: 'button', onclick: () => coLetIn(p) }, 'Let in')));
  document.body.append(box); box.querySelector('.btn.pri').focus();
}
function coKnockClose(id) { document.querySelectorAll(`.coknock[data-peer="${CSS.escape(id)}"]`).forEach(x => x.remove()); }
function coUi(error) {
  const btn = $('#collabBtn'), s = CO.s, n = s && s.state === 'in' ? (s.role === 'host' ? coGuests().length + 1 : (s.people || []).length) : 0;
  if (btn) { btn.classList.toggle('live', !!(s && s.state === 'in')); btn.setAttribute('aria-pressed', String(!!s)); btn.dataset.count = n > 1 ? String(n) : '';
    btn.setAttribute('aria-label', s && s.state === 'in' ? `Collaborate — live session, ${plural(n, 'person', 'people')}` : 'Collaborate'); }
  if (CO.dlg && CO.dlg.body.isConnected) coDialogBody(CO.dlg.body, error);
}
function openCollab(join) {
  const body = h('div', { class: 'cobody' });
  const close = modal('Collaborate', body);
  CO.dlg = { body, close, join };
  coDialogBody(body);
}
function coDialogBody(body, error) {
  const s = CO.s; body.innerHTML = '';
  const add = (...xs) => body.append(...xs.filter(x => x != null)); // append() would write "null"
  const err = error ? h('p', { class: 'coerr', role: 'alert' }, error) : null;
  const local = /^wss?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(coRelayUrl());
  const note = h('p', { class: 'muted cosmall' }, local ? 'Test version: the relay runs on this computer (node relay/local.mjs), so everyone must be on this computer — for example two browser windows.' : `Relay: ${coRelayUrl()}`);
  if (!s && CO.dlg && CO.dlg.join) { // joining from a link
    const pin = h('input', { class: 'inp', inputmode: 'numeric', autocomplete: 'off', maxLength: 6, placeholder: '6 digits', 'aria-label': 'PIN' });
    const name = h('input', { class: 'inp', maxLength: 40, value: localStorage.getItem('ideaspace.collab.name') || '', placeholder: 'How others will see you', 'aria-label': 'Your name' });
    const go = h('button', { class: 'btn pri', type: 'button', onclick: () => coJoin(CO.dlg.join, pin.value.trim(), name.value) }, 'Ask to join');
    [pin, name].forEach(x => x.addEventListener('keydown', e => { if (e.key === 'Enter') go.click(); }));
    add(h('p', { style: 'margin-top:0' }, 'You were invited to a live board. Enter the PIN the host gave you.'), err, h('label', { class: 'dklab' }, 'PIN', pin), h('label', { class: 'dklab' }, 'Your name', name),
      h('div', { class: 'mact' }, h('button', { class: 'btn', type: 'button', onclick: () => { CO.dlg.join = null; coDialogBody(body); } }, 'Cancel'), go), note);
    setTimeout(() => pin.focus(), 0); return;
  }
  if (!s) {
    const name = h('input', { class: 'inp', maxLength: 40, value: localStorage.getItem('ideaspace.collab.name') || '', placeholder: 'How others will see you', 'aria-label': 'Your name' });
    name.addEventListener('change', () => localStorage.setItem('ideaspace.collab.name', name.value.trim().slice(0, 40)));
    const link = h('input', { class: 'inp', placeholder: 'Paste a join link', 'aria-label': 'Join link' });
    add(h('p', { style: 'margin-top:0' }, `Work on “${boardTitle(cur)}” together, live. Up to 5 people, and nobody joins without your OK.`), err,
      h('ul', { class: 'clist' }, h('li', {}, 'Encrypted on your device with the PIN; the relay only passes sealed messages along.'), h('li', {}, 'Directly between browsers when possible.'), h('li', {}, 'Nothing is contacted until you start or join.')),
      h('label', { class: 'dklab' }, 'Your name', name),
      h('div', { class: 'mact' }, h('button', { class: 'btn pri costart', type: 'button', onclick: () => { localStorage.setItem('ideaspace.collab.name', name.value.trim().slice(0, 40)); coStart(); } }, 'Start a session for this board')),
      h('h4', { class: 'cohead' }, 'Join a session'), h('div', { class: 'corow' }, link, h('button', { class: 'btn', type: 'button', onclick: () => { const m = /#join=([\w-]{22})/.exec(link.value); if (!m) return coDialogBody(body, 'That doesn’t look like a join link.'); CO.dlg.join = m[1]; coDialogBody(body); } }, 'Next')), note);
    return;
  }
  if (s.state === 'starting' || s.state === 'knocking') {
    add(h('p', { style: 'margin-top:0' }, s.state === 'starting' ? 'Starting the session…' : 'Waiting for the host to let you in…'), err,
      s.state === 'knocking' ? h('p', { class: 'muted' }, 'The host sees your name and chooses Let in.') : null,
      h('div', { class: 'mact' }, h('button', { class: 'btn', type: 'button', onclick: () => coShutdown() }, 'Cancel')), note);
    return;
  }
  const people = s.role === 'host' ? coPeopleList() : (s.people || []);
  const list = h('ul', { class: 'copeople', 'aria-label': 'People in this session' }, ...people.map(x => {
    const p = s.role === 'host' ? s.peers.get(x.id) : x.host ? s.peers.get(s.hostId) : null;
    const how = p ? (p.direct ? 'direct' : 'through the relay') : '';
    return h('li', {}, h('span', { class: 'codot', style: 'background:' + x.color, 'aria-hidden': 'true' }), h('span', { class: 'coname' }, x.name + (x.id === s.me ? ' (you)' : '') + (x.host ? ' · host' : '')),
      how ? h('span', { class: 'cohow' }, how) : null,
      s.role === 'host' && p && x.id !== s.me ? h('button', { class: 'btn cormv', type: 'button', onclick: () => coRemove(p) }, 'Remove') : null); }));
  if (s.role === 'host') {
    const linkIn = h('input', { class: 'inp colink', readOnly: true, value: s.link, 'aria-label': 'Join link' });
    const lock = h('input', { type: 'checkbox', checked: !!s.locked, onchange: e => { s.locked = e.target.checked; } });
    add(h('p', { style: 'margin-top:0' }, `“${s.title}” is live. Send the link, and tell people the PIN another way (say it, or a different app).`), err,
      h('label', { class: 'dklab' }, 'Join link', h('div', { class: 'corow' }, linkIn, h('button', { class: 'btn', type: 'button', onclick: () => { linkIn.select(); navigator.clipboard && navigator.clipboard.writeText(s.link).then(() => toast('Link copied')).catch(() => {}); } }, 'Copy'))),
      h('div', { class: 'copin' }, h('span', {}, 'PIN'), h('b', { 'aria-label': 'PIN ' + s.pin.split('').join(' ') }, s.pin.slice(0, 3) + ' ' + s.pin.slice(3))),
      h('h4', { class: 'cohead' }, `People (${people.length} of 5)`), list,
      h('label', { class: 'cocheck' }, lock, 'Lock the session (no one new can ask to join)'),
      h('div', { class: 'mact' }, h('button', { class: 'btn', type: 'button', onclick: () => CO.dlg.close() }, 'Close'), h('button', { class: 'btn danger coend', type: 'button', onclick: () => coEnd() }, 'End the session')), note);
  } else {
    add(h('p', { style: 'margin-top:0' }, `You’re in ${s.hostName}’s session on “${s.title}”. Your copy is the board “${(S.cards[s.board] || {}).title || ''}”.`), err,
      h('h4', { class: 'cohead' }, 'People'), list,
      h('div', { class: 'mact' }, h('button', { class: 'btn', type: 'button', onclick: () => CO.dlg.close() }, 'Close'), h('button', { class: 'btn danger coend', type: 'button', onclick: () => coEnd() }, 'Leave the session')), note);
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
