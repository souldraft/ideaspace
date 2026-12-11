// Collaborate: a host and a guest in two separate browser profiles, with the relay running on this computer.
// Checks the join flow (link + PIN + Let in), live edits both ways, presence, safety of what arrives, and that the
// relay never sees anything readable. No internet: the relay is started here on a local port.
// Usage: node test/collab.js [appUrl] [shotDir]
const path = require('path'), fs = require('fs'), os = require('os'), { spawn } = require('child_process'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3];
const PORT = 8788, RELAY = `ws://localhost:${PORT}/ws`, TAP = path.join(os.tmpdir(), 'ideaspace-relay-tap-' + process.pid + '.txt');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
const until = async (fn, ms = 6000) => { const t = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t > ms) return v; await sleep(100); } };
(async () => {
  try { fs.unlinkSync(TAP); } catch {}
  const relay = spawn(process.execPath, [path.join(__dirname, '../../relay/local.mjs'), String(PORT)], { env: Object.assign({}, process.env, { RELAY_TAP: TAP }), stdio: 'ignore' });
  await sleep(500);
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const errors = [], outside = [], relayHits = [];
  const open = async (ctx, url) => {
    const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message));
    p.on('request', r => { const u = r.url(); if (['fetch', 'xhr', 'websocket', 'eventsource', 'other', 'document', 'script'].includes(r.resourceType()) && !u.startsWith('http://localhost') && !u.startsWith('data:') && !u.startsWith('blob:')) outside.push(u); });
    p.on('framenavigated', () => {}); await p.evaluateOnNewDocument(relayUrl => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.relay', relayUrl); }, RELAY);
    const cdp = await p.target().createCDPSession(); await cdp.send('Network.enable'); cdp.on('Network.webSocketCreated', e => relayHits.push(e.url));
    await p.setViewport({ width: 1280, height: 820 }); await p.goto(url, { waitUntil: 'load' }); await sleep(1500); return p;
  };
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const shot = async (p, n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n) }); } };

  const hostCtx = await b.createBrowserContext(), guestCtx = await b.createBrowserContext();
  const H = await open(hostCtx, APP);
  const ids = await H.evaluate(async () => {
    const board = makeCard('board', firstSpace(), { title: 'Launch plan', x: 100, y: 100 });
    const a = makeCard('note', board.id, { x: 80, y: 80, text: 'Secret plan alpha' }), c = makeCard('note', board.id, { x: 420, y: 80, text: 'Second idea' });
    const other = makeCard('note', firstSpace(), { x: 600, y: 400, text: 'Not shared' });
    S.conns = S.conns || {}; S.conns['k1'] = { id: 'k1', from: a.id, to: c.id, head: 'end' };
    await saveNow(); openBoard(board.id); return { board: board.id, a: a.id, c: c.id, other: other.id };
  });
  await sleep(500);

  await check('Nothing is contacted before a session starts (no relay connection at load)', async () => relayHits.length === 0);
  await check('Start: the dialog shows a join link with a secret after #join= and a 6-digit PIN', async () => {
    await H.click('#collabBtn'); await sleep(300);
    await H.evaluate(() => { const i = document.querySelector('.cobody input[aria-label="Your name"]'); i.value = 'Asha'; i.dispatchEvent(new Event('change')); document.querySelector('.costart').click(); });
    await until(() => H.evaluate(() => CO.s && CO.s.state === 'in'));
    const r = await H.evaluate(() => ({ link: document.querySelector('.colink').value, pin: CO.s.pin, shown: document.querySelector('.copin b').textContent, live: document.querySelector('#collabBtn').classList.contains('live'), stray: /\bnull|undefined\b/.test(document.querySelector('.cobody').textContent) }));
    await shot(H, 'collab-1-host-started.png');
    return /#join=[\w-]{22}$/.test(r.link) && /^\d{6}$/.test(r.pin) && r.shown.replace(' ', '') === r.pin && r.live && !r.stray && relayHits.length === 1; });
  const { link, pin } = await H.evaluate(() => ({ link: CO.s.link, pin: CO.s.pin }));
  await H.evaluate(() => CO.dlg.close());

  const G = await open(guestCtx, link);
  await check('Guest: opening the link asks for the PIN, and the secret leaves the address bar', async () => {
    await until(() => G.evaluate(() => !!document.querySelector('.cobody input[aria-label=PIN]')));
    const r = await G.evaluate(() => ({ hash: location.hash, pin: !!document.querySelector('.cobody input[aria-label=PIN]') }));
    return r.pin && r.hash === ''; });
  await check('A wrong PIN is refused with a clear message, and the host is not bothered', async () => {
    await G.evaluate(() => { document.querySelector('.cobody input[aria-label=PIN]').value = '000000'; document.querySelector('.cobody input[aria-label="Your name"]').value = 'Ben'; [...document.querySelectorAll('.cobody .btn.pri')].pop().click(); });
    const msg = await until(() => G.evaluate(() => (document.querySelector('.coerr') || {}).textContent), 6000);
    const knocks = await H.evaluate(() => document.querySelectorAll('.coknock').length);
    return /PIN doesn’t match/.test(msg || '') && knocks === 0 && await G.evaluate(() => !CO.s); });
  await check('The right PIN knocks; the host sees the name and chooses Let in; the guest gets the board as a new board of theirs', async () => {
    await G.evaluate(() => { CO.dlg.join = CO.dlg.join; }); // the dialog went back to the PIN form
    await G.evaluate(p => { document.querySelector('.cobody input[aria-label=PIN]').value = p; [...document.querySelectorAll('.cobody .btn.pri')].pop().click(); }, pin);
    const knock = await until(() => H.evaluate(() => (document.querySelector('.coknock') || {}).textContent));
    await shot(H, 'collab-2-knock.png');
    if (!/Ben/.test(knock || '')) throw new Error('no knock: ' + knock);
    await H.evaluate(() => document.querySelector('.coknock .btn.pri').click());
    const g = await until(() => G.evaluate(() => CO.s && CO.s.state === 'in' && cur === CO.s.board && document.querySelectorAll('.card').length >= 2 ? { title: S.cards[CO.s.board].title, text: Object.values(S.cards).filter(c => c.board === CO.s.board).map(c => c.text).sort().join('|'), conns: Object.keys(S.conns).length } : null), 8000);
    await shot(G, 'collab-3-guest-in.png');
    return g && g.title === 'Launch plan · live' && g.text === 'Second idea|Secret plan alpha' && g.conns === 1; });
  await check('Only the shared board travels: the host’s other cards are not on the guest', async () => G.evaluate(o => !S.cards[o], ids.other));
  await check('Host edits a note: the guest sees the new text', async () => {
    await H.evaluate(a => { S.cards[a].text = 'Secret plan alpha — revised'; save(); }, ids.a);
    const ok = await until(() => G.evaluate(a => S.cards[a] && S.cards[a].text === 'Secret plan alpha — revised' && (c => c && [...c.querySelectorAll('textarea')].some(t => t.value.includes('revised')))(document.querySelector(`.card[data-id="${a}"]`)), ids.a));
    if (!ok) throw new Error(JSON.stringify(await G.evaluate(a => [S.cards[a] && S.cards[a].text, (document.querySelector(`.card[data-id="${a}"]`) || {}).textContent, CO.s && CO.s.inbox.length], ids.a)));
    return ok; });
  await check('Stacking order syncs: the card the host brings to the top is on top for the guest too', async () => {
    await H.evaluate(c => raiseCard(S.cards[c], document.querySelector(`.card[data-id="${c}"]`)), ids.c);
    return until(() => G.evaluate((a, c) => S.cards[c].z > S.cards[a].z && +document.querySelector(`.card[data-id="${c}"]`).style.zIndex > +document.querySelector(`.card[data-id="${a}"]`).style.zIndex, ids.a, ids.c)); });
  await check('Guest adds a card and moves another: the host sees both, on the shared board', async () => {
    const nid = await G.evaluate(c => { const n = makeCard('note', CO.s.board, { x: 300, y: 320, text: 'From Ben' }); S.cards[c].x = 640; save(); return n.id; }, ids.c);
    return until(() => H.evaluate((n, c, bd) => S.cards[n] && S.cards[n].board === bd && S.cards[n].text === 'From Ben' && S.cards[c].x === 640 && !!document.querySelector(`.card[data-id="${n}"]`), nid, ids.c, ids.board)); });
  await check('Both change different fields of the same card at once: both changes are kept', async () => {
    await Promise.all([H.evaluate(a => { S.cards[a].color = 'pink'; save(); }, ids.a), G.evaluate(a => { S.cards[a].y = 200; save(); }, ids.a)]);
    await sleep(1500);
    const [h, g] = await Promise.all([H.evaluate(a => [S.cards[a].color, S.cards[a].y], ids.a), G.evaluate(a => [S.cards[a].color, S.cards[a].y], ids.a)]);
    return h.join() === 'pink,200' && g.join() === 'pink,200'; });
  await check('Received changes are not undo steps: Undo on the host does not undo the guest’s card', async () => {
    await H.evaluate(() => undo()); await sleep(600);
    const r = await H.evaluate(a => ({ color: S.cards[a].color, y: S.cards[a].y, ben: Object.values(S.cards).filter(c => c.text === 'From Ben').length }), ids.a);
    if (!(r.color !== 'pink' && r.y === 200 && r.ben === 1)) throw new Error(JSON.stringify(r));
    return until(() => G.evaluate(a => S.cards[a].color !== 'pink', ids.a)); });
  await check('Presence: when the guest selects a card, the host sees it outlined with the guest’s name', async () => {
    await G.evaluate(c => select(c), ids.c);
    const r = await until(() => H.evaluate(c => { const el = document.querySelector(`.card[data-id="${c}"]`); return el && el.classList.contains('co-sel') ? el.getAttribute('data-co') : null; }, ids.c));
    await shot(H, 'collab-4-presence.png');
    return r === 'Ben'; });
  await check('Deleting a card on one side deletes it on the other, with its lines', async () => {
    await H.evaluate(c => { delete S.cards[c]; delete S.conns.k1; save(); }, ids.c);
    return until(() => G.evaluate(c => !S.cards[c] && !Object.values(S.conns).some(k => k.from === c || k.to === c), ids.c)); });
  await check('What arrives is checked like an opened file: no javascript: links, no markup, no cards on other boards', async () => {
    await G.evaluate(other => coSend(CO.s.hostId, { k: 'patch', a: 'zzz', c: 99999, cards: {
      evil1: { set: { type: 'link', url: 'javascript:alert(1)', title: '<img src=x onerror=window.__pwn=1>', x: 10, y: 10, w: 280 } },
      [other]: { set: { text: 'hacked' } }, 'bad id!': { set: { type: 'note', text: 'x' } } }, conns: {} }), ids.other);
    await sleep(1500);
    return H.evaluate(other => S.cards.evil1 && !S.cards.evil1.url && S.cards[other].text === 'Not shared' && !S.cards['bad id!'] && !window.__pwn && !document.querySelector('.card img[src="x"]'), ids.other); });
  await check('People list: the host sees 2 people, the guest sees the host; the top-bar button shows the count; fits a phone', async () => {
    const h = await H.evaluate(() => { openCollab(); return { n: document.querySelectorAll('.copeople li').length, count: document.querySelector('#collabBtn').dataset.count, txt: document.querySelector('.copeople').textContent }; });
    await shot(H, 'collab-5-host-people.png'); await H.evaluate(() => CO.dlg.close());
    const g = await G.evaluate(() => { openCollab(); return document.querySelector('.copeople').textContent; });
    await shot(G, 'collab-6-guest-people.png'); await G.evaluate(() => CO.dlg.close());
    await G.setViewport({ width: 390, height: 800 }); await G.evaluate(() => openCollab()); await sleep(200);
    const fits = await G.evaluate(() => { const m = document.querySelector('.modal').getBoundingClientRect(); return m.left >= 0 && m.right <= innerWidth; });
    await shot(G, 'collab-7-guest-phone.png'); await G.evaluate(() => CO.dlg.close()); await G.setViewport({ width: 1280, height: 820 });
    if (!fits) throw new Error('dialog wider than a phone');
    return h.n === 2 && h.count === '2' && /Asha.*host/.test(h.txt) && /Ben/.test(h.txt) && /Asha/.test(g); });
  await check('The relay only ever saw sealed messages: no board text, names or PIN in anything it passed along', async () => {
    const tap = fs.readFileSync(TAP, 'utf8');
    return tap.length > 500 && !/Secret plan|From Ben|Second idea|Launch plan|Asha|"knock"|"patch"/.test(tap) && !tap.includes(pin); });
  await check('Ending: the guest is told, keeps their copy, and the session is closed on both sides', async () => {
    await H.evaluate(() => coEnd());
    const g = await until(() => G.evaluate(() => !CO.s && /ended/.test(document.querySelector('#toast').textContent)));
    const kept = await G.evaluate(a => !!S.cards[a], ids.a);
    if (!g || !kept) throw new Error(JSON.stringify(await G.evaluate(() => [!!CO.s, document.querySelector('#toast').textContent])));
    return until(() => H.evaluate(() => !CO.s && !document.querySelector('#collabBtn').classList.contains('live'))); });
  await check('Relay not running: one clear message in the dialog (no copy on top), telling you how to start it', async () => {
    await H.evaluate(() => localStorage.setItem('ideaspace.relay', 'ws://localhost:8799/ws'));
    await H.click('#collabBtn'); await sleep(200); await H.evaluate(() => document.querySelector('.costart').click());
    const r = await until(() => H.evaluate(() => { const e = document.querySelector('.coerr'); return e && { err: e.textContent, toast: document.querySelector('#toast').classList.contains('show') && /relay/.test(document.querySelector('#toast').textContent) }; }));
    await H.evaluate(() => CO.dlg.close());
    await H.evaluate(u => localStorage.setItem('ideaspace.relay', u), RELAY);
    if (!r || r.toast) throw new Error(JSON.stringify(r)); return /node relay\/local\.mjs/.test(r.err) && /Ideaspace folder/.test(r.err) && !r.toast; });
  await check('No internet: no fetch, script or connection outside this computer from either window (link-card pictures already on the board aside)', async () => { const o = outside.filter(u => !/microlink|api\.github\.com/.test(u)); if (o.length || !relayHits.every(u => u === RELAY || u === 'ws://localhost:8799/ws')) throw new Error(o.concat(relayHits).join(' ')); return true; });

  await b.close(); relay.kill();
  try { fs.unlinkSync(TAP); } catch {}
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
