// #79: Collaborate polish: a pasted PIN fills all boxes, a right PIN shows a tick, faces next to Collaborate,
// pointers glide through in-between places, name tags rest after 3 s, join and leave messages for guests too.
// The relay runs on this computer (no internet). Usage: node test/collab-polish.js [appUrl]
const path = require('path'), { spawn } = require('child_process'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', PORT = 8789, RELAY = `ws://localhost:${PORT}/ws`;
const sleep = ms => new Promise(r => setTimeout(r, ms)), results = [], errors = [];
const until = async (fn, ms = 8000) => { const t = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t > ms) return v; await sleep(100); } };
(async () => {
  const relay = spawn(process.execPath, [path.join(__dirname, '../../relay/local.mjs'), String(PORT)], { stdio: 'ignore' }); await sleep(500);
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const open = async (ctx, url) => {
    const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message));
    await p.evaluateOnNewDocument(relayUrl => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); localStorage.setItem('ideaspace.relay', relayUrl); }, RELAY);
    await p.setViewport({ width: 1280, height: 820 }); await p.goto(url, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 40000 }).catch(() => {}); await sleep(1200); return p;
  };
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const H = await open(await b.createBrowserContext(), APP);
  const board = await H.evaluate(async () => { const home = firstSpace(); const bd = makeCard('board', home, { title: 'Polish', x: 100, y: 100 }); makeCard('note', bd.id, { x: 80, y: 80, text: 'Hello' }); await saveNow(); openBoard(bd.id); return bd.id; });
  await H.click('#collabBtn'); await sleep(300);
  await H.evaluate(() => { const i = document.querySelector('.cobody input[aria-label="Your name"]'); i.value = 'Asha'; i.dispatchEvent(new Event('change')); document.querySelector('.costart').click(); });
  await until(() => H.evaluate(() => CO.s && CO.s.state === 'in'));
  const { link, pin } = await H.evaluate(() => ({ link: CO.s.link, pin: CO.s.pin })); await H.evaluate(() => CO.dlg.close());
  const G = await open(await b.createBrowserContext(), link);
  await check('PIN boxes: pasting "123456" into the first box fills all six', async () => {
    await until(() => G.evaluate(() => document.querySelectorAll('.copind').length === 6));
    await G.evaluate(() => { const bx = document.querySelector('.copind'); const dt = new DataTransfer(); dt.setData('text', '123456'); bx.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
    const v = await G.evaluate(() => [...document.querySelectorAll('.copind')].map(x => x.value).join(''));
    await G.evaluate(() => { document.querySelectorAll('.copind').forEach(x => { x.value = ''; }); });
    if (v !== '123456') throw new Error(v); return true; });
  await check('A right PIN, once let in, shows a tick before the board opens; the host sees the guest’s face next to Collaborate', async () => {
    await G.evaluate(() => { document.querySelector('.cobody input[aria-label="Your name"]').value = 'Ben'; document.querySelector('.copind').focus(); }); await G.keyboard.type(pin, { delay: 20 });
    await sleep(250); await G.evaluate(() => { if (!CO.s && !document.querySelector('.cojoinstate')) [...document.querySelectorAll('.cobody .btn.pri')].pop().click(); });
    await until(() => H.evaluate(() => !!document.querySelector('.coknock')));
    await H.evaluate(() => [...document.querySelectorAll('.coknock button')].find(x => x.textContent === 'Let in as viewer').click());
    const tick = await until(() => G.evaluate(() => !!document.querySelector('.coaccepted .coptick')), 10000);
    const closed = await until(() => G.evaluate(() => !document.querySelector('.coaccepted')), 3000);
    const face = await until(() => H.evaluate(() => { const f = document.querySelector('#coFaces .coface'); return f && { t: f.textContent, ring: getComputedStyle(f).boxShadow, label: document.querySelector('#coFaces').getAttribute('aria-label'), next: document.querySelector('#coFaces').nextElementSibling.id }; }));
    if (!(tick && closed && face && face.t === 'B' && /rgb/.test(face.ring) && /Ben/.test(face.label) && face.next === 'collabBtn')) throw new Error(JSON.stringify({ tick, closed, face })); return true; });
  await check('The guest sees the host’s face too', async () => { const f = await until(() => G.evaluate(() => (document.querySelector('#coFaces .coface') || {}).textContent)); return f === 'A'; });
  await check('A pointer moved 300 px arrives through in-between places (3 frames sampled), not in one jump', async () => {
    await G.evaluate(b => { if (cur !== b) openBoard(b); }, board); await sleep(500);
    const wrap = await G.evaluate(() => { const r = document.querySelector('#wrap').getBoundingClientRect(); return { x: r.x + 200, y: r.y + 200 }; });
    await G.mouse.move(wrap.x, wrap.y); await sleep(200); await G.mouse.move(wrap.x + 5, wrap.y); await until(() => H.evaluate(() => !!document.querySelector('.co-cursor')));
    await sleep(800);
    const x0 = await H.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('.co-cursor')).transform).e);
    await G.mouse.move(wrap.x + 305, wrap.y, { steps: 1 });
    const xs = await H.evaluate(async () => { const el = () => document.querySelector('.co-cursor'), out = [], t0 = performance.now();
      while (performance.now() - t0 < 3000) { await new Promise(r => requestAnimationFrame(r)); const e = el(); if (e) out.push(new DOMMatrix(getComputedStyle(e).transform).e); } return out; });
    const end = xs[xs.length - 1], mid = [...new Set(xs.map(Math.round))].filter(x => Math.abs(x - x0) > 3 && Math.abs(x - end) > 3);
    if (!(end - x0 > 250 && mid.length >= 3)) throw new Error(JSON.stringify({ x0, end, mid: mid.slice(0, 8) })); return true; });
  await check('The name tag fades after 3 seconds without moving, and comes back when the pointer moves', async () => {
    const idle = await until(() => H.evaluate(() => { const e = document.querySelector('.co-cursor'); return e && e.classList.contains('idle') && getComputedStyle(e.querySelector('span')).opacity === '0'; }), 6000);
    const wrap = await G.evaluate(() => { const r = document.querySelector('#wrap').getBoundingClientRect(); return { x: r.x + 300, y: r.y + 260 }; });
    await G.mouse.move(wrap.x, wrap.y); const back = await until(() => H.evaluate(() => { const e = document.querySelector('.co-cursor'); return e && !e.classList.contains('idle'); }), 3000);
    if (!(idle && back)) throw new Error(JSON.stringify({ idle, back })); return true; });
  const T = await open(await b.createBrowserContext(), link);
  await check('A third person joining shows “Cara joined as a viewer” to the guest too; leaving shows “Cara left”', async () => {
    await until(() => T.evaluate(() => document.querySelectorAll('.copind').length === 6));
    await T.evaluate(() => { document.querySelector('.cobody input[aria-label="Your name"]').value = 'Cara'; document.querySelector('.copind').focus(); }); await T.keyboard.type(pin, { delay: 20 });
    await sleep(250); await T.evaluate(() => { if (!CO.s && !document.querySelector('.cojoinstate')) [...document.querySelectorAll('.cobody .btn.pri')].pop().click(); });
    await until(() => H.evaluate(() => !!document.querySelector('.coknock')));
    await H.evaluate(() => [...document.querySelectorAll('.coknock button')].find(x => x.textContent === 'Let in as viewer').click());
    const joined = await until(() => G.evaluate(() => [...document.querySelectorAll('#toast, .toast, [role=status]')].some(t => /Cara joined as a viewer/.test(t.textContent))), 10000);
    const faces = await G.evaluate(() => [...document.querySelectorAll('#coFaces .coface')].map(f => f.textContent).join(''));
    await T.evaluate(() => coEnd());
    const left = await until(() => G.evaluate(() => [...document.querySelectorAll('#toast, .toast, [role=status]')].some(t => /Cara left/.test(t.textContent))), 10000);
    if (!(joined && faces === 'AC' && left)) throw new Error(JSON.stringify({ joined, faces, left })); return true; });
  await b.close(); relay.kill();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})().catch(e => { console.error(e.message, errors); process.exit(2); });
