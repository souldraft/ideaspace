// #11: a quote inside a Markdown link can't break out of the address, in notes (mdHtml) and in the help panel's
// release notes (mdLite). Usage: node test/md-quotes.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
const EVIL = ['[x](https://a.com/"onmouseover="alert(1))', "[x](https://a.com/'onmouseover='alert(1))", '[x](https://a.com/"><img src=y onerror=alert(1)>)'];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => { errors.push('dialog: ' + d.message()); d.dismiss(); });
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const inspect = root => { const as = [...root.querySelectorAll('a')]; return { links: as.length, attrs: as.map(a => a.getAttributeNames().join(',')), on: [...root.querySelectorAll('*')].some(e => e.getAttributeNames().some(n => /^on/i.test(n))), imgs: root.querySelectorAll('img').length }; };
  for (const evil of EVIL) {
    await check(`Note: ${evil.slice(0, 36)}… shows at most one link and no on… attribute or injected tag`, async () => {
      const id = await p.evaluate(t => { const c = makeCard('note', cur, { x: 60, y: 900, w: 320, text: t }); save(); render(); select(null); return c.id; }, evil); await sleep(400);
      const r = await p.evaluate((id, src) => { const md = document.querySelector(`.card[data-id="${id}"] .md`); const box = document.createElement('div'); box.innerHTML = mdHtml(src);
        const f = el => { const as = [...el.querySelectorAll('a')]; return { links: as.length, on: [...el.querySelectorAll('*')].some(e => e.getAttributeNames().some(n => /^on/i.test(n))), imgs: el.querySelectorAll('img').length }; };
        return { card: md ? f(md) : null, fn: f(box) }; }, id, evil);
      await p.evaluate(id => { delete S.cards[id]; render(); }, id);
      const want = /\s/.test(evil) ? 0 : 1; // with a space it is plain text, never a link
      const ok = x => x.links === want && !x.on && x.imgs === 0;
      if (!(ok(r.fn) && (!r.card || ok(r.card)))) throw new Error(JSON.stringify(r)); return true; });
    await check(`Help panel release notes: ${evil.slice(0, 36)}… gives the same safe result`, async () => {
      const r = await p.evaluate(src => { const el = mdLite('Notes\n- ' + src); const as = [...el.querySelectorAll('a')]; return { links: as.length, on: [...el.querySelectorAll('*')].some(e => e.getAttributeNames().some(n => /^on/i.test(n))), imgs: el.querySelectorAll('img').length, href: as[0] && as[0].getAttribute('href') }; }, evil);
      const want = /\s/.test(evil) ? 0 : 1;
      if (!(r.links === want && !r.on && r.imgs === 0 && (!want || /^https:\/\/a\.com\//.test(r.href)))) throw new Error(JSON.stringify(r)); return true; });
  }
  await check('Ordinary links still work in both: [Docs](https://example.org/a?b=1&c=2)', async () => {
    const r = await p.evaluate(() => { const box = document.createElement('div'); box.innerHTML = mdHtml('[Docs](https://example.org/a?b=1&c=2)'); const l = mdLite('[Docs](https://example.org/a?b=1&c=2)');
      return [box.querySelector('a').href, box.querySelector('a').textContent, l.querySelector('a').href, l.querySelector('a').textContent]; });
    if (!(r[0] === 'https://example.org/a?b=1&c=2' && r[1] === 'Docs' && r[2] === r[0] && r[3] === 'Docs')) throw new Error(JSON.stringify(r)); return true; });
  await sleep(300);
  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
