// #10: every stored address opens through openExternal (http/https only, noopener, noreferrer). A link card holding a
// javascript: or data: address (as an old backup could) shows no View/Open and its title opens nothing; a normal link
// opens in the viewer and in a new tab; a Page link with a bad address has its Open turned off. Usage: node test/open-links.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.setRequestInterception(true); p.on('request', r => /^(http:\/\/localhost|data:|blob:)/.test(r.url()) ? r.continue() : r.abort());
  let tabs = 0; b.on('targetcreated', t => { if (t.type() === 'page') tabs++; });
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.previews', 'off'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  await p.evaluate(() => { window.__opened = []; const real = window.open; window.open = (...a) => { __opened.push(a); return null; }; });
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  for (const bad of ['javascript:alert(1)', 'data:text/html,<script>alert(1)</script>']) {
    await check(`A link card whose stored address is “${bad.slice(0, 22)}…” has no View or Open, and clicking its title opens nothing`, async () => {
      const id = await p.evaluate(bad => { const id = 'bad' + Math.random().toString(36).slice(2, 8); S.cards[id] = { id, type: 'link', board: cur, x: 60, y: 900, w: 300, url: bad, title: 'Old bad link', created: Date.now() }; render(); select(id); return id; }, bad); await sleep(300);
      const r = await p.evaluate(id => { const el = document.querySelector(`.card[data-id="${id}"]`); const btns = [...el.querySelectorAll('.ctb button')].map(x => x.textContent); const a = el.querySelector('.lk-title'); return { btns, href: a.getAttribute('href') }; }, id);
      const t0 = tabs; await p.evaluate(id => { const a = document.querySelector(`.card[data-id="${id}"] .lk-title`); a.click(); a.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true })); }, id); await sleep(400);
      const viewer = await p.evaluate(() => !!document.querySelector('#viewer')), opened = await p.evaluate(() => __opened.length);
      await p.evaluate(id => { delete S.cards[id]; render(); }, id);
      if (r.btns.some(x => /View|Open/.test(x)) || r.href !== null || viewer || opened || tabs !== t0) throw new Error(JSON.stringify({ r, viewer, opened, tabs: tabs - t0 })); return true; });
  }
  await check('openExternal refuses javascript:, data: and empty addresses, and opens https with noopener,noreferrer', async () => {
    const r = await p.evaluate(() => { __opened.length = 0; const a = [openExternal('javascript:alert(1)'), openExternal('data:text/html,x'), openExternal(''), openExternal(' JAVASCRIPT:alert(1)')]; openExternal('https://example.org/x'); return { nulls: a.every(x => x === null), opened: __opened.map(x => x.join(' ')) }; });
    if (!(r.nulls && r.opened.length === 1 && r.opened[0] === 'https://example.org/x _blank noopener,noreferrer')) throw new Error(JSON.stringify(r)); return true; });
  await check('A normal https link card opens in the viewer (title click) and in a new tab (Open ↗)', async () => {
    const id = await p.evaluate(() => { __opened.length = 0; const c = makeCard('link', cur, { x: 60, y: 900, w: 300, url: 'https://example.org/page', title: 'Example' }); save(); render(); select(c.id); return c.id; }); await sleep(300);
    await p.evaluate(id => document.querySelector(`.card[data-id="${id}"] .lk-title`).click(), id); await sleep(300);
    const src = await p.evaluate(() => { const f = document.querySelector('#viewer iframe'); return f && f.src; }); await p.evaluate(() => closeViewer()); await sleep(200);
    await p.evaluate(id => [...document.querySelectorAll(`.card[data-id="${id}"] .ctb button`)].find(x => /Open/.test(x.textContent)).click(), id); await sleep(200);
    const opened = await p.evaluate(() => __opened.map(x => x.join(' ')));
    if (!(src === 'https://example.org/page' && opened[0] === 'https://example.org/page _blank noopener,noreferrer')) throw new Error(JSON.stringify({ src, opened })); return true; });
  await check('Page: a link block with a bad address has its Open turned off (no address on it)', async () => {
    await p.click('#viewSwitch [data-tool-tab="page"]'); await sleep(500); await p.click('.tvnew, .tvemptynew'); await sleep(700);
    await p.evaluate(() => pgAddAt(0, 'link')); await sleep(300);
    await p.evaluate(() => { const u = document.querySelector('.pglinkurl'); u.focus(); }); await p.keyboard.type('javascript:alert(1)'); await sleep(200);
    const bad = await p.evaluate(() => { const o = document.querySelector('.pglinkopen'); return { href: o.getAttribute('href'), off: o.getAttribute('aria-disabled'), red: document.querySelector('.pglinkurl').classList.contains('bad') }; });
    await p.evaluate(() => { const u = document.querySelector('.pglinkurl'); u.select(); }); await p.keyboard.type('https://example.org/'); await sleep(200);
    const good = await p.evaluate(() => document.querySelector('.pglinkopen').getAttribute('href'));
    if (!(bad.href === null && bad.off === 'true' && bad.red && good === 'https://example.org/')) throw new Error(JSON.stringify({ bad, good })); return true; });
  await check('No window.open in the app skips openExternal (source check)', async () => {
    const r = await p.evaluate(async () => { const files = [...document.querySelectorAll('script[src]')].map(s => s.src); const hits = [];
      for (const f of files) { const t = await (await fetch(f)).text(); const n = (t.match(/window\.open\(/g) || []).length; if (n && !/core\.js$/.test(f)) hits.push(f.split('/').pop() + ':' + n); } return hits; });
    if (r.length) throw new Error(r.join(', ')); return true; });
  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
