// #177: “Save to Ideaspace” is quick. The bookmark window never waits for a link preview; pictures are converted once, not at every load and save.
// The preview service is answered by this test. Usage: node test/save-speed.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', sleep = ms => new Promise(r => setTimeout(r, ms)), results = [], errors = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r === true && errors.length === n, name, JSON.stringify(r) + errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  let ctx, answer = false, asked = 0;
  const open = async (url, ready = () => typeof started !== 'undefined' && started) => { const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message)); await p.setViewport({ width: 1300, height: 860 });
    await p.evaluateOnNewDocument(() => { for (const k of ['saveme.seenHowTo', 'ideaspace.seenStart', 'ideaspace.tourDone']) localStorage.setItem(k, '1'); });
    await p.setRequestInterception(true); p.on('request', r => { const u = r.url();
      if (u.startsWith(new URL(APP).origin) || /^(data|blob):/.test(u)) return r.continue();
      if (u.startsWith('https://api.microlink.io/')) { if (u.includes('example.com')) asked++; if (answer) return r.respond({ contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ status: 'success', data: { title: 'Found title', description: 'Found words', image: { url: 'https://example.com/p.png' } } }) }); return; /* never answered */ }
      r.abort(); });
    await p.goto(url); await p.waitForFunction(ready, { timeout: 60000, polling: 50 }); return p; };
  const stored = p => p.evaluate(async () => Object.values((await store.v2.load()).cards));
  ctx = await b.createBrowserContext(); let p = await open(APP);
  await p.evaluate(async () => { makeCard('board', firstSpace(), { id: 'bSpeed', title: 'Speed' }); S.lastSave = 'bSpeed'; await saveNow(); }); 

  const save = q => q.evaluate(async () => { const t = performance.now(); document.querySelector('.savebtn').click(); while (!document.querySelector('.sv-done') && performance.now() - t < 8000) await new Promise(r => setTimeout(r, 20)); return [!!document.querySelector('.sv-done'), Math.round(performance.now() - t)]; });
  await check('The bookmark window saves at once, though the preview service never answers', async () => {
    const q = await open(APP + '?save=1&url=' + encodeURIComponent('https://example.com/story') + '&title=My%20own%20title'); const r = await save(q), c = (await stored(p)).filter(c => c.url === 'https://example.com/story'); await q.close().catch(() => {});
    return r[0] && r[1] < 3000 && c.length === 1 && c[0].board === 'bSpeed' && c[0].title === 'My own title' && !asked || { r, c, asked }; });
  await check('Its preview comes by itself when the board is opened', async () => {
    answer = true; await p.close(); p = await open(APP + '#b=bSpeed'); let c; for (let i = 0; i < 40; i++) { c = (await stored(p)).find(c => c.url === 'https://example.com/story'); if (c && c.img) break; await sleep(250); } return !!c && /p\.png$/.test(c.img) && c.desc === 'Found words' && c.title === 'My own title' || c; });
  await check('A save that fails says so, and “Try again” saves it, once', async () => {
    const q = await open(APP + '?save=1&url=' + encodeURIComponent('https://example.com/second') + '&title=Second'); await q.evaluate(() => { window.__s = store.v2.save; store.v2.save = async () => { throw new Error('disk full'); }; document.querySelector('.savebtn').click(); });
    await sleep(800); const said = await q.evaluate(() => [document.querySelector('.savebtn') && document.querySelector('.savebtn').textContent, !!document.querySelector('.sv-done')].join()); await q.evaluate(() => { store.v2.save = window.__s; }); const r = await save(q); await q.close().catch(() => {});
    const n = (await stored(p)).filter(c => c.url === 'https://example.com/second').length; return said === 'Not saved. Try again,false' && r[0] && n === 1 || { said, r, n }; });

  const PICS = 12;
  await check('Pictures: stored and read back exactly, also in a new window', async () => {
    await p.evaluate(async n => { for (let i = 0; i < n; i++) { const u = new Uint8Array(60001 + i); for (let j = 0; j < u.length; j++) u[j] = (j * 31 + i * 7 + (j >> 8)) & 255; let s = ''; for (const x of u) s += String.fromCharCode(x); makeCard('image', 'bSpeed', { id: 'pic' + i, src: 'data:image/png;base64,' + btoa(s) }); }
      makeCard('image', 'bSpeed', { id: 'picOdd', src: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg"/>' }); makeCard('image', 'bSpeed', { id: 'picPad', src: 'data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA' }); await saveNow(); }, PICS);
    const srcs = q => q.evaluate(() => JSON.stringify(Object.values(S.cards).filter(c => /^pic/.test(c.id)).map(c => [c.id, c.src]).sort())), a = await srcs(p); const q = await open(APP); const c = await srcs(q); await q.close(); return a === c && a.length > PICS * 80000 || { same: a === c, len: a.length }; });
  await check('Pictures are converted once: loading again and saving a note convert none', async () => {
    const q = await open(APP); const r = await q.evaluate(async () => { let n = 0; const real = Blob.prototype.arrayBuffer; Blob.prototype.arrayBuffer = function () { n++; return real.call(this); }; const F = Uint8Array.fromBase64; let m = 0; if (F) Uint8Array.fromBase64 = (...x) => { m++; return F.apply(Uint8Array, x); }; const A = window.atob; window.atob = x => { m++; return A(x); };
      S = migrate(await store.load()); await startEngine(); makeCard('note', 'bSpeed', { id: 'nSpeed', text: 'clip' }); await saveNow(); const s = await store.load(); return { n, m, there: !!s.cards.nSpeed, pics: Object.keys(s.cards).filter(k => /^pic/.test(k)).length }; }); await q.close();
    return r.n === 0 && r.m === 0 && r.there && r.pics === PICS + 2 || r; });
  await check('A picture added in another window is there after loading again', async () => {
    const q = await open(APP); await p.evaluate(async () => { makeCard('image', 'bSpeed', { id: 'picNew', src: 'data:image/png;base64,' + btoa('new picture') }); await saveNow(); }); const s = await q.evaluate(async () => (await store.load()).cards.picNew.src); await q.close(); return s === 'data:image/png;base64,' + Buffer.from('new picture').toString('base64') || s; });
  await check('An older browser without the built-in conversion gives the same pictures', async () => {
    const q = await ctx.newPage(); q.on('pageerror', e => errors.push(e.message)); await q.evaluateOnNewDocument(() => { delete Uint8Array.fromBase64; delete Uint8Array.prototype.toBase64; }); await q.goto(APP); await q.waitForFunction(() => typeof started !== 'undefined' && started, { timeout: 60000 });
    const get = x => x.evaluate(() => JSON.stringify(Object.values(S.cards).filter(c => /^pic\d|^picOdd|^picPad/.test(c.id)).map(c => [c.id, c.src]).sort())); const same = await get(q) === await get(p); await q.close(); return same; });

  await b.close(); let bad = 0; for (const [ok, n, x] of results) { if (!ok) bad++; console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (ok ? '' : '  ' + String(x).slice(0, 400))); }
  console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
