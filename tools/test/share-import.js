// #9: opening a share link (#share=…) is safe. Too long or too big links are refused with a message and the page still
// works; javascript: addresses, unknown card types and __proto__ keys are dropped; a normal board imports with fresh ids.
// Usage: node test/share-import.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const pack = (obj, raw) => p.evaluate(async (obj, raw) => {
    const bytes = raw ? new Uint8Array(raw).fill(32) : new TextEncoder().encode(typeof obj === 'string' ? obj : JSON.stringify(obj));
    const z = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
    let s = ''; for (const x of z) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }, obj, raw);
  const toastText = () => p.evaluate(() => document.querySelector('#toast').textContent);
  const responsive = () => p.evaluate(() => new Promise(r => { const t = performance.now(); setTimeout(() => r(performance.now() - t < 500), 0); }));
  const n = () => p.evaluate(() => Object.keys(S.cards).length);
  const open = async code => { await p.evaluate(code => { document.querySelectorAll('.modal').forEach(m => m.remove()); receiveShare(code); }, code); };

  await check('A link that unpacks to 50 MB is refused within 2 seconds with “broken or incomplete”, and the page still responds', async () => {
    const code = await pack(null, 50 * 1024 * 1024); const n0 = await n(), t = Date.now();
    await open(code); for (let i = 0; i < 40 && !/broken or incomplete/.test(await toastText()); i++) await sleep(50);
    const ms = Date.now() - t, msg = await toastText(), ok = await responsive();
    if (!(ms < 2000 && /broken or incomplete/.test(msg) && ok && (await n()) === n0 && !(await p.evaluate(() => !!document.querySelector('.modal'))))) throw new Error(JSON.stringify({ ms, msg, ok })); return true; });
  await check('A link longer than 200,000 characters is refused before decoding', async () => {
    await p.evaluate(() => { document.querySelector('#toast').textContent = ''; window.__inflated = 0; const real = IdeaspaceShare.inflateCapped; IdeaspaceShare.inflateCapped = (...a) => { __inflated++; return real(...a); }; });
    await open('A'.repeat(200001)); await sleep(300);
    return /broken or incomplete/.test(await toastText()) && (await p.evaluate(() => __inflated)) === 0; });
  await check('Bad cards are dropped: a javascript: address, an unknown card type and a __proto__ key', async () => {
    const code = await pack('{"v":1,"title":"Mixed","root":"r1","cards":[{"id":"a1","type":"link","board":"r1","url":"javascript:alert(1)","title":"bad link"},{"id":"a2","type":"virus","board":"r1"},{"id":"a3","type":"note","board":"r1","text":"ok","__proto__":{"polluted":true}},{"id":"a4","type":"link","board":"r1","url":"https://example.org/","title":"good"}],"conns":[]}');
    await open(code); await sleep(300); await p.evaluate(() => [...document.querySelectorAll('.modal .btn.pri')].pop().click()); await sleep(600);
    const r = await p.evaluate(() => { const kids = children(cur); return { types: kids.map(c => c.type).sort(), urls: kids.map(c => c.url).filter(Boolean), polluted: ({}).polluted === true || kids.some(c => Object.getPrototypeOf(c) !== Object.prototype || c.polluted) }; });
    // the javascript: link stays as a card with no address (sanitizeCard drops the url), never a live javascript: link
    if (!(!r.types.includes('virus') && r.urls.every(u => /^https:/.test(u)) && r.urls.length === 1 && !r.polluted)) throw new Error(JSON.stringify(r)); return true; });
  await check('A normal shared board of 20 cards and its lines imports; a second import gets fresh ids', async () => {
    const cards = Array.from({ length: 20 }, (_, i) => ({ id: 'n' + i, type: 'note', board: 'rb', x: 40 * i, y: 20, w: 200, text: 'card ' + i }));
    const conns = Array.from({ length: 5 }, (_, i) => ({ id: 'k' + i, from: 'n' + i, to: 'n' + (i + 1) }));
    const code = await pack({ v: 1, title: 'Twenty', root: 'rb', cards, conns });
    const ids = [];
    for (let k = 0; k < 2; k++) { await open(code); await sleep(300); await p.evaluate(() => [...document.querySelectorAll('.modal .btn.pri')].pop().click()); await sleep(600);
      ids.push(await p.evaluate(() => { const kids = children(cur); return { ids: kids.map(c => c.id), lines: Object.values(S.conns).filter(k => kids.some(c => c.id === k.from)).length }; })); }
    const overlap = ids[0].ids.filter(x => ids[1].ids.includes(x)).length;
    if (!(ids[0].ids.length === 20 && ids[1].ids.length === 20 && ids[0].lines === 5 && overlap === 0 && !ids[0].ids.includes('n0'))) throw new Error(JSON.stringify(ids)); return true; });
  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
