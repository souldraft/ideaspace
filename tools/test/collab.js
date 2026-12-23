// Collaborate: a host and guests in separate browser profiles, with the relay running on this computer.
// Join flow (6-box PIN, wrong PIN, turned away, Ask again, editor / viewer), what is shared (scope), live edits,
// undo of your own changes only, colours, pointers, reconnecting, guest copies, the PIN lock, and that the relay
// never sees anything readable. No internet: the relay is started here on a local port.
// Usage: node test/collab.js [appUrl] [shotDir]
const path = require('path'), fs = require('fs'), os = require('os'), { spawn } = require('child_process'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3];
// RELAY_KIND=hosted runs the same checks on the hosted relay's own code (collab-hosted.js).
// RELAY_URL=wss://…/ws/ runs them through the real online relay (needs the internet; not part of the full run), and
// RELAY_ONLY=1 blocks direct connections, as some networks do, so everything passes through the relay.
const REAL = process.env.RELAY_URL, HOSTED = !!REAL || process.env.RELAY_KIND === 'hosted', PORT = HOSTED ? 8795 : 8788, RELAY = REAL || `ws://localhost:${PORT}/ws${HOSTED ? '/' : ''}`, TAP = path.join(os.tmpdir(), 'ideaspace-relay-tap-' + process.pid + '.txt');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [], errors = [];
const until = async (fn, ms = 6000) => { const t = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t > ms) return v; await sleep(100); } };
(async () => {
  try { fs.unlinkSync(TAP); } catch {}
  const relay = REAL ? { kill() {} } : spawn(process.execPath, [path.join(__dirname, HOSTED ? 'worker-shim.mjs' : '../../relay/local.mjs'), String(PORT)], { env: Object.assign({}, process.env, { RELAY_TAP: TAP }), stdio: 'ignore' });
  await sleep(500);
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const outside = [], relayHits = []; let sent = ''; // sent: everything the browsers gave the real relay
  const open = async (ctx, url) => {
    const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message));
    p.on('request', r => { const u = r.url(); if (['fetch', 'xhr', 'websocket', 'eventsource', 'other', 'document', 'script'].includes(r.resourceType()) && !u.startsWith('http://localhost') && !u.startsWith('data:') && !u.startsWith('blob:')) outside.push(u); });
    await p.evaluateOnNewDocument(relayUrl => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.relay', relayUrl); }, RELAY);
    if (process.env.RELAY_ONLY) await p.evaluateOnNewDocument(() => { const R = window.RTCPeerConnection; window.RTCPeerConnection = class extends R { constructor() { super({ iceServers: [], iceTransportPolicy: 'relay' }); } }; });
    const cdp = await p.target().createCDPSession(); await cdp.send('Network.enable'); cdp.on('Network.webSocketCreated', e => relayHits.push(e.url)); if (REAL) cdp.on('Network.webSocketFrameSent', e => { sent += e.response.payloadData + '\n'; });
    await p.setViewport({ width: 1280, height: 820 }); await p.goto(url, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500); return p;
  };
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const shot = async (p, n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n) }); } };
  const typePin = async (p, pin) => { await p.evaluate(() => document.querySelector('.copind').focus()); await p.keyboard.type(pin, { delay: 20 }); };
  const submit = p => sleep(250).then(() => p.evaluate(() => { if (!CO.s && document.querySelectorAll('.copind').length === 6 && !document.querySelector('.cojoinstate')) [...document.querySelectorAll('.cobody .btn.pri')].pop().click(); }));

  const hostCtx = await b.createBrowserContext(), guestCtx = await b.createBrowserContext(), thirdCtx = await b.createBrowserContext();
  const H = await open(hostCtx, APP);
  const ids = await H.evaluate(async () => {
    const home = firstSpace();
    const board = makeCard('board', home, { title: 'Launch plan', x: 100, y: 100 });
    const a = makeCard('note', board.id, { x: 80, y: 80, text: 'Secret plan alpha' }), c = makeCard('note', board.id, { x: 420, y: 80, text: 'Second idea' });
    const priv = addSpaceNamed('Private'); const other = makeCard('note', priv, { x: 600, y: 400, text: 'Not shared' });
    S.conns = S.conns || {}; S.conns['k1'] = { id: 'k1', from: a.id, to: c.id, head: 'end' };
    await saveNow(); openBoard(board.id); return { home, board: board.id, a: a.id, c: c.id, priv, other: other.id };
  });
  await sleep(500);

  await check('Nothing is contacted before a session starts (no relay connection at load)', async () => relayHits.length === 0);
  await check('Start: “This space” is chosen by default; Start sharing gives a join link with a secret after #join= and a 6-digit PIN', async () => {
    await H.click('#collabBtn'); await sleep(300);
    const def = await H.evaluate(() => [...document.querySelectorAll('.coscope input[type=radio]')].map(r => r.value + ':' + r.checked).join(','));
    await shot(H, 'collab-0-start.png');
    await H.evaluate(() => { const i = document.querySelector('.cobody input[aria-label="Your name"]'); i.value = 'Asha'; i.dispatchEvent(new Event('change')); document.querySelector('.costart').click(); });
    await until(() => H.evaluate(() => CO.s && CO.s.state === 'in'));
    const r = await H.evaluate(() => ({ link: document.querySelector('.colink').value, pin: CO.s.pin, shown: document.querySelector('.copin b').textContent, live: document.querySelector('#collabBtn').classList.contains('live'), scope: CO.s.scope, stray: /\bnull|undefined\b/.test(document.querySelector('.cobody').textContent) }));
    await shot(H, 'collab-1-host-started.png');
    return def === 'space:true,some:false,all:false' && /#join=[\w-]{22}$/.test(r.link) && /^\d{6}$/.test(r.pin) && r.shown.replace(' ', '') === r.pin && r.live && !r.stray && r.scope.join() === ids.home && relayHits.length === 1; });
  const { link, pin } = await H.evaluate(app => ({ link: app + '#join=' + CO.s.link.split('#join=')[1], pin: CO.s.pin }), APP); // the page under test, also with the real relay
  const wrongPin = String((+pin + 1) % 1e6).padStart(6, '0');
  await H.evaluate(() => CO.dlg.close());

  const G = await open(guestCtx, link);
  await check('Guest: the link asks for the PIN in 6 boxes, and the secret leaves the address bar', async () => {
    await until(() => G.evaluate(() => document.querySelectorAll('.copind').length === 6));
    return G.evaluate(() => location.hash === '' && document.querySelectorAll('.copind').length === 6 && document.querySelector('.copind').inputMode === 'numeric'); });
  await check('PIN boxes: typing moves to the next box, Backspace goes back, a pasted 6-digit code fills them all', async () => {
    await G.evaluate(() => document.querySelector('.copind').focus()); await G.keyboard.type('12', { delay: 20 });
    const a1 = await G.evaluate(() => [...document.querySelectorAll('.copind')].indexOf(document.activeElement));
    await G.keyboard.press('Backspace'); await G.keyboard.press('Backspace');
    const a2 = await G.evaluate(() => [[...document.querySelectorAll('.copind')].indexOf(document.activeElement), [...document.querySelectorAll('.copind')].map(x => x.value).join('')]);
    await G.evaluate(() => { const b = document.querySelector('.copind'); const dt = new DataTransfer(); dt.setData('text', '98 76 54'); b.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
    const a3 = await G.evaluate(() => [...document.querySelectorAll('.copind')].map(x => x.value).join(''));
    await G.evaluate(() => { document.querySelectorAll('.copind').forEach(x => { x.value = ''; }); });
    if (!(a1 === 2 && a2[0] === 0 && a2[1] === '' && a3 === '987654')) throw new Error(JSON.stringify([a1, a2, a3]));
    return true; });
  await check('A wrong PIN is refused: a clear message with tries left, the boxes shake, and the host is not bothered', async () => {
    await G.evaluate(() => { document.querySelector('.cobody input[aria-label="Your name"]').value = 'Ben'; });
    await typePin(G, wrongPin); await submit(G);
    const msg = await until(() => G.evaluate(() => (document.querySelector('.coerr') || {}).textContent), 6000);
    const shaking = await G.evaluate(() => document.querySelector('.copinbox').classList.contains('shake'));
    await shot(G, 'collab-2-wrong-pin.png');
    const knocks = await H.evaluate(() => document.querySelectorAll('.coknock').length);
    if (!/didn’t work.*4 tries left/.test(msg || '')) throw new Error(msg);
    return shaking && knocks === 0 && await G.evaluate(() => !CO.s); });
  await check('Right PIN: the host sees the name with Turn away, Let in as viewer, Let in as editor', async () => {
    await typePin(G, pin); await submit(G);
    const knock = await until(() => H.evaluate(() => { const k = document.querySelector('.coknock'); return k && [k.textContent, [...k.querySelectorAll('button')].map(x => x.textContent).join('|')]; }));
    await shot(H, 'collab-3-knock.png');
    return knock && /Ben/.test(knock[0]) && knock[1] === 'Turn away|Let in as viewer|Let in as editor'; });
  await check('Turned away: the guest sees “Not let in” with Ask again and Close — no PIN boxes, no error banner', async () => {
    await H.evaluate(() => [...document.querySelectorAll('.coknock button')].find(x => x.textContent === 'Turn away').click());
    const r = await until(() => G.evaluate(() => { const st = document.querySelector('.cojoinstate'); return st && { t: st.textContent, btns: [...document.querySelectorAll('.cobody .mact button')].map(x => x.textContent).join('|'), boxes: document.querySelectorAll('.copind').length, err: !!document.querySelector('.coerr') }; }));
    await shot(G, 'collab-4-turned-away.png');
    return r && /Not let in/.test(r.t) && r.btns === 'Close|Ask again' && r.boxes === 0 && !r.err; });
  await check('Ask again knocks again; Let in as editor: the guest gets the shared space (with the board inside it) as a space of their own', async () => {
    await G.evaluate(() => [...document.querySelectorAll('.cobody .mact button')].find(x => x.textContent === 'Ask again').click());
    await until(() => H.evaluate(() => !!document.querySelector('.coknock')));
    await H.evaluate(() => [...document.querySelectorAll('.coknock button')].find(x => x.textContent === 'Let in as editor').click());
    const g = await until(() => G.evaluate(b => CO.s && CO.s.state === 'in' && S.cards[b] ? { spaces: S.spaces.map(x => x.name).join('|'), text: Object.values(S.cards).filter(c => c.board === b).map(c => c.text).sort().join('|'), conns: Object.keys(S.conns).length, viewer: CO.s.viewer } : null, ids.board), 8000);
    if (!g) throw new Error('not in');
    await G.evaluate(b => openBoard(b), ids.board); await sleep(400);
    await shot(G, 'collab-5-guest-in.png');
    return /Space 1 · live/.test(g.spaces) && g.text === 'Second idea|Secret plan alpha' && g.conns === 1 && g.viewer === false; });
  await check('Live indicator: a coral-red glow around the window (not the orange accent) and a chip — host “You’re sharing this space”, guest “You’re in a live board”', async () => {
    const hs = await H.evaluate(() => { const g = document.querySelector('#coGlow'), c = document.querySelector('#coChip'); return g && c && { chip: c.getAttribute('aria-label'), pe: getComputedStyle(g).pointerEvents, shadow: getComputedStyle(g).boxShadow, accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() }; });
    const gs = await G.evaluate(() => { const c = document.querySelector('#coChip'); return !!document.querySelector('#coGlow') && c && c.getAttribute('aria-label'); });
    await shot(H, 'collab-5b-live-indicator.png');
    if (!hs || !/Live · 1 space · 2 people/.test(hs.chip) || !/You’re sharing this space/.test(hs.chip) || !/You’re in a live board/.test(gs || '')) throw new Error(JSON.stringify([hs, gs]));
    return hs.pe === 'none' && /255, 77, 109/.test(hs.shadow) && !/241, 90, 36/.test(hs.shadow); });
  await check('The glow never covers buttons: a click at a top-bar button reaches the button; under reduce motion the glow is steady', async () => {
    const hit = await H.evaluate(() => { const b = document.querySelector('#collabBtn').getBoundingClientRect(); const el = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !!(el && el.closest('#collabBtn')); });
    const edge = await H.evaluate(() => { const el = document.elementFromPoint(3, 400); return !el || el.id !== 'coGlow'; });
    await H.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); // motion.js follows the device on its change event (#56), which can come late on a busy computer
    const anim = await until(() => H.evaluate(() => { const n = getComputedStyle(document.querySelector('#coGlow')).animationName; return n === 'none' && n; }), 3000);
    await H.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
    if (!(hit && edge && anim === 'none')) throw new Error(JSON.stringify({ hit, edge, anim })); return true; });
  await check('#18: the Live chip sits in the top bar, fully visible when there is room, else the Collaborate button says it (1280, 1000, 390 px)', async () => {
    const look = () => H.evaluate(() => { const c = document.querySelector('#coChip'); const cr = c.getBoundingClientRect(), hr = document.querySelector('header').getBoundingClientRect(); const hit = document.elementFromPoint(cr.left + cr.width / 2, cr.top + cr.height / 2);
      return { inHeader: !!c.closest('header'), within: cr.top >= hr.top - 1 && cr.bottom <= hr.bottom + 1, seen: !!(hit && hit.closest('#coChip')), whole: c.scrollWidth <= c.clientWidth + 1 && cr.width > 40, text: c.innerText, tip: c.title, compact: document.body.classList.contains('co-compact'), btnLabel: document.querySelector('#collabBtn').getAttribute('aria-label') || '', btnSeen: (b => { const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!(e && e.closest('#collabBtn')); })(document.querySelector('#collabBtn')) }; });
    const out = [];
    for (const w of [1280, 1000, 390]) { await H.setViewport({ width: w, height: 820 }); await sleep(700); out.push([w, await look()]); }
    await H.setViewport({ width: 1280, height: 820 }); await sleep(500);
    // Wide: the chip shows. Narrow (no room left of the tabs): the chip hides and the Collaborate button carries the words.
    const bad = out.filter(([, r]) => !(r.compact ? (r.btnSeen && /Live · 1 space · 2 people/.test(r.btnLabel)) : (r.inHeader && r.within && r.seen && r.whole && /Live · 2/.test(r.text) && /sharing this space/.test(r.tip))));
    if (!out.some(([, r]) => !r.compact)) throw new Error('chip never shown: ' + JSON.stringify(out));
    if (bad.length) throw new Error(JSON.stringify(bad)); return true; });
  await check('#18: with Collaborate open during a live session, the dialog is on top: its title and buttons are what a click reaches', async () => {
    await H.evaluate(() => openCollab()); await sleep(500);
    const r = await H.evaluate(() => { const m = [...document.querySelectorAll('.modal')].pop(); if (!m) return null; const top = el => { const b = el.getBoundingClientRect(); const x = document.elementFromPoint(b.left + Math.min(20, b.width / 2), b.top + b.height / 2); return !!(x && (x === el || el.contains(x))); };
      const title = m.querySelector('h2, h3, .mtitle, b') || m.firstElementChild; const btns = [...m.querySelectorAll('button')].filter(b => b.offsetParent);
      const corner = document.elementFromPoint(m.getBoundingClientRect().left + 6, m.getBoundingClientRect().top + 6);
      return { title: top(title), buttons: btns.length && btns.every(top), corner: !!(corner && corner.closest('.modal')) }; });
    await shot(H, 'collab-5c-dialog-over-live.png');
    await H.evaluate(() => CO.dlg && CO.dlg.close()); await sleep(200);
    if (!(r && r.title && r.buttons && r.corner)) throw new Error(JSON.stringify(r)); return true; });
  await check('#18: a card at the very top of the board can be clicked and dragged while live', async () => {
    const id = await H.evaluate(() => { const w = document.querySelector('#wrap'); w.scrollTo(0, 0); const c = makeCard('note', cur, { x: Math.round(w.scrollLeft + w.clientWidth / 2 - 100), y: 0, w: 200, text: 'top card' }); save(); render(); select(null); return c.id; }); await sleep(300);
    const at = await H.evaluate(id => { const b = document.querySelector(`.card[data-id="${id}"]`).getBoundingClientRect(); const x = b.left + 30, y = b.top + 8; const el = document.elementFromPoint(x, y); return { x, y, hit: !!(el && el.closest(`.card[data-id="${id}"]`)), y0: S.cards[id].y, x0: S.cards[id].x }; }, id);
    await H.mouse.move(at.x, at.y); await H.mouse.down(); await H.mouse.move(at.x + 40, at.y + 60, { steps: 6 }); await H.mouse.up(); await sleep(300);
    const moved = await H.evaluate((id, a) => S.cards[id].y > a.y0 + 20 && S.cards[id].x > a.x0 + 10, id, at);
    await H.evaluate(id => { delete S.cards[id]; save(); render(); }, id);
    if (!(at.hit && moved)) throw new Error(JSON.stringify({ at, moved })); return true; });
  await check('The glow shows only on a shared space: on the host’s private space it goes away, and comes back on the shared one', async () => {
    await H.evaluate(p => openBoard(p), ids.priv); await sleep(700);
    const off = await H.evaluate(() => !document.querySelector('#coGlow') && !document.querySelector('#coChip'));
    await H.evaluate(b => openBoard(b), ids.board); await sleep(700);
    return off && await H.evaluate(() => !!document.querySelector('#coGlow')); });
  await check('Only the shared scope travels: the host’s other space and its cards are not on the guest', async () => G.evaluate(o => !S.cards[o] && !S.spaces.some(x => /Private/.test(x.name)), ids.other));
  await check('Host edits a note: the guest sees the new text', async () => {
    await H.evaluate(a => { S.cards[a].text = 'Secret plan alpha — revised'; save(); }, ids.a);
    return until(() => G.evaluate(a => S.cards[a] && S.cards[a].text === 'Secret plan alpha — revised' && (c => c && [...c.querySelectorAll('textarea')].some(t => t.value.includes('revised')))(document.querySelector(`.card[data-id="${a}"]`)), ids.a)); });
  await check('Stacking order syncs: the card the host brings to the top is on top for the guest too', async () => {
    await H.evaluate(c => raiseCard(S.cards[c], document.querySelector(`.card[data-id="${c}"]`)), ids.c);
    return until(() => G.evaluate((a, c) => S.cards[c].z > S.cards[a].z && +document.querySelector(`.card[data-id="${c}"]`).style.zIndex > +document.querySelector(`.card[data-id="${a}"]`).style.zIndex, ids.a, ids.c)); });
  let benCard;
  await check('Guest adds a card and moves another: the host sees both; the new card carries the guest’s colour (a dot on the host’s screen)', async () => {
    benCard = await G.evaluate((c, bd) => { const n = makeCard('note', bd, { x: 300, y: 320, text: 'From Ben' }); S.cards[c].x = 640; save(); return n.id; }, ids.c, ids.board);
    const ok = await until(() => H.evaluate((n, c, bd) => S.cards[n] && S.cards[n].board === bd && S.cards[n].text === 'From Ben' && S.cards[c].x === 640 && !!document.querySelector(`.card[data-id="${n}"] .co-bydot`), benCard, ids.c, ids.board));
    const col = await Promise.all([H.evaluate(n => S.cards[n].byColor, benCard), G.evaluate(() => CO.s.color)]);
    return ok && col[0] === col[1] && col[0] !== '#3D63C9'; });
  await check('Both change different fields of the same card at once: both changes are kept', async () => {
    await Promise.all([H.evaluate(a => { S.cards[a].color = 'pink'; save(); }, ids.a), G.evaluate(a => { S.cards[a].y = 200; save(); }, ids.a)]);
    await sleep(1500);
    const [h, g] = await Promise.all([H.evaluate(a => [S.cards[a].color, S.cards[a].y], ids.a), G.evaluate(a => [S.cards[a].color, S.cards[a].y], ids.a)]);
    return h.join() === 'pink,200' && g.join() === 'pink,200'; });
  await check('Undo only undoes your own changes: the host’s Undo doesn’t wipe the guest’s later text on the same card', async () => {
    await H.evaluate(c => { S.cards[c].text = 'Host wrote this'; save(); }, ids.c); await sleep(900);
    await until(() => G.evaluate(c => S.cards[c].text === 'Host wrote this', ids.c));
    await G.evaluate(c => { S.cards[c].text = 'Ben wrote this after'; save(); }, ids.c);
    await until(() => H.evaluate(c => S.cards[c].text === 'Ben wrote this after', ids.c));
    await H.evaluate(() => undo()); await sleep(800);
    const r = await H.evaluate((c, n) => [S.cards[c].text, !!S.cards[n]], ids.c, benCard);
    if (!(r[0] === 'Ben wrote this after' && r[1])) throw new Error(JSON.stringify(r)); return true; });
  await check('Presence: the guest’s selection is outlined with their name, and their pointer shows in their colour', async () => {
    await G.evaluate(c => select(c), ids.c);
    const r = await until(() => H.evaluate(c => { const el = document.querySelector(`.card[data-id="${c}"]`); return el && el.classList.contains('co-sel') ? el.getAttribute('data-co') : null; }, ids.c));
    for (let i = 0; i < 6; i++) { await G.mouse.move(500 + i * 20, 500 + i * 10); await sleep(120); }
    const cur = await until(() => H.evaluate(() => { const c = document.querySelector('.co-cursor'); return c && c.textContent; }));
    await shot(H, 'collab-6-presence.png');
    return r === 'Ben' && cur === 'Ben'; });
  await check('Deleting a card on one side deletes it on the other, with its lines', async () => {
    await H.evaluate(c => { delete S.cards[c]; delete S.conns.k1; save(); }, ids.c);
    return until(() => G.evaluate(c => !S.cards[c] && !Object.values(S.conns).some(k => k.from === c || k.to === c), ids.c)); });
  await check('What arrives is checked like an opened file: no javascript: links, no markup, nothing outside the shared spaces', async () => {
    await G.evaluate((other, bd) => coSend(CO.s.hostId, { k: 'patch', a: 'zzz', c: 99999, cards: {
      evil1: { set: { type: 'link', board: bd, url: 'javascript:alert(1)', title: '<img src=x onerror=window.__pwn=1>', x: 10, y: 10, w: 280 } },
      [other]: { set: { text: 'hacked' } }, sneaky: { set: { type: 'note', board: 'unsorted', text: 'x' } }, 'bad id!': { set: { type: 'note', text: 'x' } } }, conns: {} }), ids.other, ids.board);
    await sleep(1500);
    return H.evaluate(other => S.cards.evil1 && !S.cards.evil1.url && S.cards[other].text === 'Not shared' && !S.cards.sneaky && !S.cards['bad id!'] && !window.__pwn && !document.querySelector('.card img[src="x"]'), ids.other); });
  await check('Viewer: when the host makes the guest a viewer, the guest can’t change anything (and the host ignores changes anyway)', async () => {
    await H.evaluate(() => coSetRole(coGuests()[0], 'viewer'));
    await until(() => G.evaluate(() => CO.s.viewer && document.body.classList.contains('co-viewer')));
    await G.evaluate(a => select(a), ids.a); await G.keyboard.press('Delete'); await sleep(300);
    const stillThere = await G.evaluate(a => !!S.cards[a], ids.a);
    const tools = await G.evaluate(() => getComputedStyle(document.querySelector('#tools')).display);
    await G.evaluate(a => coSend(CO.s.hostId, { k: 'patch', a: CO.s.tag, c: 99999, cards: { [a]: { set: { text: 'viewer edit' } } }, conns: {} }), ids.a); await sleep(1000);
    const host = await H.evaluate(a => S.cards[a].text, ids.a);
    await shot(G, 'collab-7-viewer.png');
    await H.evaluate(() => coSetRole(coGuests()[0], 'editor')); await until(() => G.evaluate(() => !CO.s.viewer));
    return stillThere && tools === 'none' && host !== 'viewer edit'; });
  await check('#131: a viewer made an editor can type at once, without the board being redrawn first; a locked card stays locked', async () => {
    const lk = await H.evaluate(b => { const n = makeCard('note', b, { x: 80, y: 420, text: 'Locked one', locked: true }); save(); render(); return n.id; }, ids.board); await until(() => G.evaluate(i => !!document.querySelector(`.card[data-id="${i}"]`), lk));
    await H.evaluate(() => coSetRole(coGuests()[0], 'viewer')); await until(() => G.evaluate(() => CO.s.viewer && document.body.classList.contains('co-viewer')));
    const ro = await G.evaluate(a => { const t = [...document.querySelectorAll(`.card[data-id="${a}"] textarea`)]; return t.length > 0 && t.every(x => x.readOnly); }, ids.a);
    const n0 = await G.evaluate(() => { document.activeElement.blur(); select(null); return Object.keys(S.cards).length; }); await G.keyboard.type('nrdotfkcismp', { delay: 25 }); await G.evaluate(() => { document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: (d => (d.setData('text/plain', 'https://example.org/x'), d))(new DataTransfer()), bubbles: true, cancelable: true })); addCard('note', 50, 50); useTemplate(TEMPLATES[0]); }); await sleep(500);
    const v = await G.evaluate(() => ({ n: Object.keys(S.cards).length, open: document.querySelectorAll('.pop, .modal, #rightbar:not([hidden])').length, mode })); await G.focus('#q'); await G.keyboard.type('nots', { delay: 20 }); await G.keyboard.press('Backspace'); const q = await G.evaluate(() => { const x = $('#q'), t = x.value; x.value = ''; x.dispatchEvent(new Event('input')); x.blur(); return t; });
    if (!(v.n === n0 && !v.open && !v.mode && q === 'not')) throw new Error('a viewer could still change things: ' + JSON.stringify({ n0, v, q }));
    const faces = await G.evaluate(() => (document.querySelector('#coFaces') || {}).textContent); if (/null|undefined/.test(faces || '')) throw new Error('faces: ' + faces);
    await H.evaluate(() => coSetRole(coGuests()[0], 'editor')); await until(() => G.evaluate(() => !CO.s.viewer));
    const was = await G.evaluate(a => S.cards[a].text, ids.a); await G.evaluate(a => focusCard(a), ids.a); await G.keyboard.type(' typed', { delay: 20 }); await G.evaluate(() => document.activeElement.blur());
    const got = await until(() => H.evaluate((a, t) => S.cards[a].text === t, ids.a, was + ' typed')); const locked = await G.evaluate(i => [...document.querySelectorAll(`.card[data-id="${i}"] textarea`)].every(x => x.readOnly), lk);
    await G.evaluate((a, t) => { S.cards[a].text = t; save(); }, ids.a, was); await until(() => H.evaluate((a, t) => S.cards[a].text === t, ids.a, was)); await H.evaluate(i => { delete S.cards[i]; save(); render(); }, lk); await sleep(500);
    if (!(ro && got && locked)) throw new Error(JSON.stringify({ ro, got, locked })); return true; });
  await check('Scope: the host adds a space during the session; the guest gets it; taking it away again stops sharing it', async () => {
    await H.evaluate((h, p) => coSetScope([h, p], 'some'), ids.home, ids.priv);
    const got = await until(() => G.evaluate(o => S.cards[o] && S.cards[o].text === 'Not shared' && S.spaces.some(x => x.name === 'Private · live'), ids.other));
    await H.evaluate(h => coSetScope([h], 'space'), ids.home);
    const off = await until(() => G.evaluate(() => !S.spaces.some(x => x.name === 'Private · live') && S.spaces.some(x => x.name === 'Private')));
    await H.evaluate(o => { S.cards[o].text = 'Changed after unsharing'; save(); }, ids.other); await sleep(1200);
    return got && off && await G.evaluate(o => S.cards[o].text === 'Not shared', ids.other); });
  await check('A new space made during the session is not shared until the host says so', async () => {
    const sid = await H.evaluate(() => { const id = addSpaceNamed('Brand new'); save(); return id; }); await sleep(900);
    const t = await H.evaluate(() => document.querySelector('#toast').textContent);
    const guest = await G.evaluate(() => S.spaces.some(x => /Brand new/.test(x.name)));
    await H.evaluate(() => { document.querySelector('#toast').classList.remove('show'); });
    return /not shared/.test(t) && /Share it/.test(t) && !guest && sid; });
  await check('Reconnecting: when the guest’s connection drops they see “Reconnecting…”, keep editing, and both sides’ changes merge when it’s back', async () => {
    await G.evaluate(() => { window._said = []; const t = toast; window.toast = (...a) => { _said.push(String(a[0])); return t(...a); }; CO.s.ws.close(); });
    const label = await until(() => G.evaluate(() => (document.querySelector('#coStatus') || {}).textContent));
    await shot(G, 'collab-8-reconnecting.png');
    await G.evaluate(a => { S.cards[a].text = 'Edited while offline'; save(); }, ids.a);
    await H.evaluate(n => { S.cards[n].text = 'Host edit meanwhile'; save(); }, benCard);
    const ok = await until(() => Promise.all([H.evaluate(a => S.cards[a].text === 'Edited while offline', ids.a), G.evaluate(n => S.cards[n].text === 'Host edit meanwhile' && CO.s.state === 'in' && !document.querySelector('#coStatus'), benCard)]).then(x => x.every(Boolean)), 12000);
    await sleep(800); const said = await G.evaluate(() => _said.filter(t => /Ben (left|joined)/.test(t))); if (said.length) throw new Error('the guest is told about itself: ' + said.join(' | '));
    return /Reconnecting/.test(label || '') && ok; });
  await check('Reconnecting: when the host’s connection drops, the guest is told and keeps working; it all comes back together', async () => {
    await H.evaluate(() => CO.s.ws.close());
    const label = await until(() => G.evaluate(() => /host’s connection/.test((document.querySelector('#coStatus') || {}).textContent || '')));
    await G.evaluate(a => { S.cards[a].color = 'green'; save(); }, ids.a);
    const ok = await until(() => H.evaluate(a => S.cards[a].color === 'green' && CO.s.state === 'in', ids.a), 12000);
    return label && ok && await G.evaluate(() => CO.s.state === 'in'); });
  await check('People list: the host sees 2 people with editor / viewer choice, the guest sees the host; names in their colours; fits a phone', async () => {
    const h = await H.evaluate(() => { openCollab(); return { n: document.querySelectorAll('.copeople li').length, count: document.querySelector('#collabBtn').dataset.count, txt: document.querySelector('.copeople').textContent, role: !!document.querySelector('.corole') }; });
    await shot(H, 'collab-9-host-people.png'); await H.evaluate(() => CO.dlg.close());
    const g = await G.evaluate(() => { openCollab(); return document.querySelector('.copeople').textContent; });
    await G.setViewport({ width: 390, height: 800 }); await sleep(200);
    const fits = await G.evaluate(() => { const m = document.querySelector('.modal').getBoundingClientRect(); return m.left >= 0 && m.right <= innerWidth; });
    await shot(G, 'collab-10-guest-phone.png'); await G.evaluate(() => CO.dlg.close()); await G.setViewport({ width: 1280, height: 820 });
    return h.n === 2 && h.count === '2' && h.role && /Asha.*host/.test(h.txt) && /Ben/.test(h.txt) && /Asha/.test(g) && fits; });
  await check('PIN guess limit: after 5 wrong tries the session locks and the next person is told it is locked', async () => {
    const T = await open(thirdCtx, link);
    let last = '';
    for (let i = 0; i < 6; i++) {
      await until(() => T.evaluate(() => document.querySelectorAll('.copind').length === 6 || !!document.querySelector('.cojoinstate')));
      if (await T.evaluate(() => !!document.querySelector('.cojoinstate'))) break;
      await T.evaluate(() => { document.querySelector('.cobody input[aria-label="Your name"]').value = 'Eve'; document.querySelectorAll('.copind').forEach(x => { x.value = ''; }); });
      await typePin(T, String((+pin + 2 + i) % 1e6).padStart(6, '0')); await submit(T);
      last = await until(() => T.evaluate(() => !CO.s && ((document.querySelector('.cojoinstate') || document.querySelector('.coerr') || {}).textContent)), 6000);
    }
    await shot(T, 'collab-11-locked.png');
    const host = await H.evaluate(() => CO.s.locked);
    await H.evaluate(() => { CO.s.locked = false; CO.s.wrong = 0; });
    await T.close();
    if (!/locked/.test(last || '')) throw new Error(last);
    return host; });
  await check('The relay only ever saw sealed messages: no board text, names or PIN in anything it passed along', async () => {
    const tap = REAL ? sent : fs.readFileSync(TAP, 'utf8');
    // Short names are matched only as whole words: sealed messages are long base64 text, where "Ben" turns up by chance.
    const m = tap.match(/Secret plan|From Ben|Second idea|Launch plan|top card|(?<![A-Za-z0-9+\/])(?:Asha|Ben)(?![A-Za-z0-9+\/])|"knock"|"patch"|Not shared/);
    if (m) throw new Error(`readable text in the relay log: “${m[0]}” near “${tap.slice(Math.max(0, m.index - 30), m.index + 30)}”`);
    return tap.length > 500 && !tap.includes(pin); });
  await check('“Guests may keep a copy” off: when the session ends, the shared space is removed from the guest’s device; the PIN stops working', async () => {
    const kd = await H.evaluate(() => { openCollab(); const l = [...document.querySelectorAll('.cocheck')].find(l => /keep a copy/.test(l.textContent)); if (!l) return 'no box: ' + (CO.s && CO.s.state) + ' ' + document.querySelector('.cobody').textContent.slice(0, 160); l.querySelector('input').click(); CO.dlg.close(); return 'ok'; });
    if (kd !== 'ok') throw new Error(kd);
    await until(() => G.evaluate(() => CO.s.keep === false));
    await H.evaluate(() => coEnd());
    const g = await until(() => G.evaluate(() => !CO.s && /ended/.test(document.querySelector('#toast').textContent)));
    const gone = await G.evaluate(bd => !S.cards[bd] && !S.spaces.some(x => /live/.test(x.name)), ids.board);
    const h = await until(() => H.evaluate(() => !CO.s && !document.querySelector('#collabBtn').classList.contains('live')));
    const T2 = await open(thirdCtx, link);
    await until(() => T2.evaluate(() => document.querySelectorAll('.copind').length === 6));
    await T2.evaluate(() => { document.querySelector('.cobody input[aria-label="Your name"]').value = 'Late'; }); await typePin(T2, pin); await submit(T2);
    const ended = await until(() => T2.evaluate(() => (document.querySelector('.cojoinstate') || {}).textContent));
    await T2.close();
    return g && gone && h && /Session ended/.test(ended || ''); });
  await check('Whole workspace needs a second yes: “Everyone you let in will see all your spaces”', async () => {
    await H.evaluate(() => { openCollab(); document.querySelector('.coscope input[value=all]').click(); document.querySelector('.costart').click(); });
    const t = await H.evaluate(() => document.querySelector('.cojoinstate').textContent);
    await shot(H, 'collab-12-whole-confirm.png');
    await H.evaluate(() => { [...document.querySelectorAll('.cobody .btn')].find(x => x.textContent === 'Back').click(); CO.dlg.close(); });
    return /Everyone you let in will see all your spaces/.test(t) && await H.evaluate(() => !CO.s); });
  await check('Relay not running: one clear message in the dialog (no copy on top), telling you how to start it', async () => {
    await H.evaluate(() => localStorage.setItem('ideaspace.relay', 'ws://localhost:8799/ws'));
    await H.click('#collabBtn'); await sleep(200); await H.evaluate(() => document.querySelector('.costart').click());
    const r = await until(() => H.evaluate(() => { const e = document.querySelector('.coerr'); return e && { err: e.textContent, toast: document.querySelector('#toast').classList.contains('show') && /relay/.test(document.querySelector('#toast').textContent) }; }));
    await H.evaluate(() => CO.dlg.close());
    await H.evaluate(u => localStorage.setItem('ideaspace.relay', u), RELAY);
    if (!r || r.toast) throw new Error(JSON.stringify(r)); return /node relay\/local\.mjs/.test(r.err) && /Ideaspace folder/.test(r.err); });
  await check('No internet: no fetch, script or connection outside this computer from any window (link-card pictures already on the board aside)', async () => { const o = outside.filter(u => !/microlink|api\.github\.com/.test(u)); if (o.length || !relayHits.every(u => (HOSTED ? u.startsWith(RELAY) && /^[0-9a-f]{64}$/.test(u.slice(RELAY.length)) : u === RELAY) || u === 'ws://localhost:8799/ws')) throw new Error(o.concat(relayHits).join(' ')); return true; });

  await b.close(); relay.kill();
  try { fs.unlinkSync(TAP); } catch {}
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : ''))); console.error(e.message, errors); process.exit(2); });
