// #185 moving to getideaspace.com with both addresses alive (decision 031): one button carries every board, picture and document from
// the old address to the new one. http://localhost:<port> stands in for the old address, http://127.0.0.1:<port> for the new one.
// Usage: node test/move.js [appUrl]      BROWSER=firefox node test/move.js   (Firefox: set FIREFOX to its program)
const puppeteer = require('puppeteer-core'); const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [], errors = [];
const OLD = (process.argv[2] || 'http://localhost:8765/app/').replace('127.0.0.1', 'localhost'), NEW = OLD.replace('localhost', '127.0.0.1');
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVQIW2P8z8DwnwEJMDIwMDAwAAA8+gQBiKD9zQAAAABJRU5ErkJggg==';
const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r === true && errors.length === n, name, JSON.stringify(r) + errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
(async () => {
  const fox = process.env.BROWSER === 'firefox';
  const b = await puppeteer.launch(fox ? { browser: 'firefox', executablePath: process.env.FIREFOX, headless: true, defaultViewport: null, args: ['--width=1300', '--height=940'], extraPrefsFirefox: { 'dom.disable_open_during_load': false } } : { executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  let ctx; const ready = p => p.waitForFunction(() => typeof started !== 'undefined' && started, { timeout: 60000 });
  const fresh = async () => { if (ctx) await ctx.close(); ctx = await b.createBrowserContext(); };
  const open = async url => { const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept()); if (!fox) await p.setViewport({ width: 1300, height: 860 });
    await p.goto(url, { waitUntil: 'load' }); await ready(p); await p.evaluate(() => { for (const k of ['saveme.seenHowTo', 'ideaspace.seenStart', 'ideaspace.tourDone']) localStorage.setItem(k, '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); }); await sleep(900); return p; };
  /** Boards with a picture, a line, a second space, a background and a map, as somebody has them at the old address. */
  const fill = async () => { const p = await open(OLD); await p.evaluate(async png => {
      S.spaces.push({ id: 'sTwo', name: 'Second' }); makeCard('board', 'sTwo', { id: 'bTwo', title: 'In the second space' });
      makeCard('board', 'home', { id: 'bOld', title: 'Old board', x: 900, y: 700 }); makeCard('note', 'bOld', { id: 'nOld', x: 40, y: 40, text: 'line one\nline two', la: { 1: 'right' } }); makeCard('image', 'bOld', { id: 'iOld', x: 400, y: 40, src: png });
      S.conns.kOld = { id: 'kOld', from: 'nOld', to: 'iOld', head: 'end' }; makeCard('note', 'home', { id: 'nBin', text: 'in the bin' }); S.cards.nBin.trashed = Date.now(); await saveNow(); await saveChain;
      await store.tools.putToolDoc('maps', { id: 'mOld', title: 'Old map', kind: 'mind', rootId: 'a', nodes: { a: { text: 'Centre' } }, edges: [] }); }, PNG); await sleep(700); const s = await state(p); await p.close(); return s; };
  const state = p => p.evaluate(async () => canonJSON({ cards: S.cards, conns: S.conns, spaces: S.spaces, maps: (await store.tools.toolDocs('maps')).map(m => [m.id, m.title, m.nodes]) }));
  const popup = async (p, act) => { const w = new Promise(r => p.once('popup', r)); await act(); const q = await w; if (q) q.on('pageerror', e => errors.push(e.message)); return q; };
  const says = async (p, re, ms = 30000) => { let t = ''; for (const end = Date.now() + ms; Date.now() < end; await sleep(200)) { t = await p.evaluate(() => [...document.querySelectorAll('#toast, .toast, #moveVeil')].map(t => t.textContent).join(' | ')).catch(() => t); if (new RegExp(re).test(t)) return true; } throw new Error('never said “' + re + '”, only: ' + t); }; // asked from outside: a tab behind another window is paused
  const btn = (p, sel, text) => p.evaluate((sel, text) => { const x = [...document.querySelectorAll(sel + ' button, ' + sel + ' a')].find(x => x.textContent.trim() === text); if (!x) throw new Error('no button ' + text); x.click(); }, sel, text);

  await fresh(); let was = await fill(), p, q;
  await check('New address, start screen: “Bring my boards over” brings everything, identical: spaces, pictures, lines, the Trash and a map', async () => {
    p = await open(NEW + '?moved'); await p.evaluate(() => openStart()); q = await popup(p, () => p.click('#startScreen .stmove button')); await says(p, 'Your boards are here'); const now = await state(p); return now === was || { now: now.slice(0, 900), was: was.slice(0, 900) }; });
  await check('The small window closes by itself, and the start screen is gone', async () => { await sleep(1500); return q.isClosed() && !(await p.$('#startScreen')) && !(await p.$('#moveVeil')); });
  await check('After a reload everything is still there', async () => { await p.reload(); await ready(p); await sleep(600); return await state(p) === was; });
  await check('The old address still has its boards, and says where they are now', async () => { q = await open(OLD + '?moving'); const t = await q.$eval('#moveBanner', e => e.textContent); return /Your boards moved to getideaspace\.com on/.test(t) && await state(q) === was || t; });
  await check('“Send again”: only what is new comes over; your changes at the new address stay', async () => {
    await p.evaluate(async () => { S.cards.nOld.text = 'changed at the new address'; await saveNow(); await saveChain; }); await q.evaluate(async () => { makeCard('note', 'bOld', { id: 'nLate', text: 'made later' }); await saveNow(); await saveChain; }); await p.close();
    const w = await popup(q, () => btn(q, '#moveBanner', 'Send again')); await says(w, '1 card came over'); const r = await w.evaluate(() => ({ kept: S.cards.nOld.text, late: S.cards.nLate && S.cards.nLate.text, n: Object.keys(S.cards).length, maps: null, said: [...document.querySelectorAll('#toast, .toast')].map(t => t.textContent).join() }));
    r.maps = await w.evaluate(async () => (await store.tools.toolDocs('maps')).length); const had = Object.keys(JSON.parse(was).cards).length; return r.kept === 'changed at the new address' && r.late === 'made later' && r.n === had + 1 && r.maps === 1 && /1 card had been changed in both places/.test(r.said) || { r, had }; });

  await fresh(); was = await fill();
  await check('Old address, banner: “Take my boards along” opens the new address with everything in it', async () => { q = await open(OLD + '?moving'); const w = await popup(q, () => btn(q, '#moveBanner', 'Take my boards along')); await says(w, 'Your boards are here'); const now = await state(w); await q.bringToFront(); await q.waitForFunction(() => /Your boards moved/.test(document.getElementById('moveBanner').textContent), { timeout: 15000 }); return now === was || now.slice(0, 900); });

  await fresh(); await fill();
  await check('Boards already made at the new address: the old ones are added beside them, in spaces of their own, nothing is replaced', async () => {
    p = await open(NEW + '?moved'); await p.evaluate(async () => { makeCard('note', 'home', { id: 'nMine', text: 'mine' }); await saveNow(); await saveChain; }); const n = await p.evaluate(() => Object.keys(S.cards).length);
    await popup(p, () => p.evaluate(() => moveBring())); await says(p, 'Your boards are here'); const r = await p.evaluate(() => ({ mine: S.cards.nMine && S.cards.nMine.text, spaces: S.spaces.map(s => s.name), old: S.cards.bOld.board, two: S.cards.bTwo.board, conn: !!S.conns.kOld, all: Object.keys(S.cards).length }));
    return r.mine === 'mine' && r.spaces.join() === 'Space 1,Space 1 (old address),Second' && r.old === 'mv-home' && r.two === 'sTwo' && r.conn && r.all === n + 10 || { r, n }; });

  await fresh();
  await check('Nothing at the old address: it says so, and nothing changes', async () => { p = await open(NEW + '?moved'); const a = await state(p); await popup(p, () => p.evaluate(() => moveBring())); await says(p, 'no boards of yours at the old address'); return await state(p) === a; });
  await check('Without boards of your own, the old address leads straight to the new one, also with a shared link', async () => { q = await ctx.newPage(); await q.goto(OLD + '?moving#share=abc'); await q.waitForFunction(x => location.href.startsWith(x), { timeout: 30000 }, NEW); await sleep(2500); const at = await q.evaluate(() => location.href); return at.startsWith(NEW) || at; }); // asked from the page: Firefox's tool keeps the old address

  await check('A bookmark button made at the old address: without boards there, or after the move, the page is offered at the new address', async () => {
    const clip = '&save=1&url=' + encodeURIComponent('https://example.com/a?b=1&c=2') + '&title=Saved%20page', go = async () => { const w = await ctx.newPage(); await w.goto(OLD + '?moving' + clip); await w.waitForSelector('.savebtn', { timeout: 30000 }); await sleep(800); const r = await w.evaluate(() => ({ at: location.href, url: document.querySelector('.sv input.inp').value, title: document.querySelector('.sv-title').value })); return { w, r }; };
    await fresh(); const a = await go(); await a.w.click('.savebtn'); await sleep(1500); p = await open(NEW); const there = await p.evaluate(() => Object.values(S.cards).some(c => c.url === 'https://example.com/a?b=1&c=2'));
    await fresh(); await fill(); const b = await go(); await b.w.evaluate(() => localStorage.setItem('ideaspace.movedAt', '1')); const c = await go();
    return a.r.at.startsWith(NEW) && a.r.url === 'https://example.com/a?b=1&c=2' && a.r.title === 'Saved page' && there && b.r.at.startsWith(OLD) && c.r.at.startsWith(NEW) || { a: a.r, there, b: b.r, c: c.r }; });

  await check('If stored boards could not be opened, the old address never sends you away as if it were empty', async () => { await fresh(); const o = await open(OLD); return o.evaluate(async () => { const a = await moveUntouched(); store.upgradeFailed = 'test'; const b = await moveUntouched(); return a === true && b === false; }); });

  await fresh(); was = await fill();
  await check('The other window is closed too early: it says so, and the boards are still at the old address', async () => { p = await open(NEW + '?moved'); const w = await popup(p, () => p.evaluate(() => { moveBring(); })); await w.close(); await says(p, 'closed before the boards came over'); q = await open(OLD); return await state(q) === was; });
  await check('Saving fails at the new address: it says so, and the old address doesn’t think the boards have moved', async () => { await p.evaluate(() => { store.save = () => Promise.reject(new Error('full')); }); errors.length = 0; const w = await popup(p, () => p.evaluate(() => { moveBring(); })); await says(p, 'Not everything could be brought over'); await sleep(300); errors.length = 0; const at = await q.evaluate(() => localStorage.getItem('ideaspace.movedAt')); return at === null || at; });
  await check('The old address never answers: after the waiting time it says so; Cancel stops at once; the page is free again', async () => {
    const r = await p.evaluate(async () => { const w = { closed: false, postMessage() {} }, now = Date.now, t = now(); const a = moveTake(w); const up = !!document.getElementById('moveVeil'); Date.now = () => now() + 46000; const x = moveSays(await a); Date.now = now;
      const b = moveTake(w); document.querySelector('#moveVeil button').click(); const y = moveSays(await b); moveFinished({ ok: false, cancelled: true }); return { up, x, y, veil: !!document.getElementById('moveVeil') }; });
    return r.up && /didn’t answer/.test(r.x) && /^Stopped/.test(r.y) && !r.veil || r; });
  await check('Any other website gets nothing: boards go only to the new address, and only boards from the old one are taken', async () => {
    const o = await ctx.newPage(); await o.goto(NEW.replace('/app/', '/privacy.html')); // the same computer, but not the window that asked
    const r = await p.evaluate(async () => { const w = { closed: false, postMessage() {} }; let got = false; moveTake(w).then(() => { got = true; }); window.postMessage({ ideaspaceMove: 'boards', data: { cards: {}, spaces: [] } }, '*'); await new Promise(r => setTimeout(r, 600)); w.closed = true; return got; });
    const src = await (await fetch(OLD + 'js/move.js')).text(); return r === false && !/postMessage\([^)]*'\*'\)/.test(src); });

  await b.close(); results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (ok ? '' : '  →  ' + w)));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
