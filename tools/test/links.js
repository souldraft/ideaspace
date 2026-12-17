// Add-link box (empty each time, http/https only, a clear message when wrong) and link cards without a preview
// (the domain and a title made from the address, no grey "Heading"; ↻ Preview and Rename work). No internet: every
// request outside this computer is blocked, so previews always fail here. Usage: node test/links.js [appUrl] [shotDir]
const path = require('path'), fs = require('fs'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3]; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.setRequestInterception(true); p.on('request', r => { const u = r.url(); if (/^(http:\/\/localhost|data:|blob:)/.test(u)) r.continue(); else r.abort(); });
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const openBox = async () => { await p.evaluate(() => { document.activeElement.blur(); document.querySelector('#tools [data-tool="link"]').click(); }); await sleep(250); };
  const boxState = () => p.evaluate(() => { const m = document.querySelector('.modal'); if (!m) return null; const e = m.querySelector('.askerr'); return { value: m.querySelector('input').value, err: e && !e.hidden ? e.textContent : '', focus: document.activeElement === m.querySelector('input') }; });
  const n0 = await p.evaluate(() => Object.keys(S.cards).length);
  await check('The add-link box opens empty and focused, every time (also after typing and cancelling)', async () => {
    await openBox(); const a = await boxState(); await p.keyboard.type('half typed'); await p.evaluate(() => [...document.querySelectorAll('.modal .btn')].find(x => x.textContent === 'Cancel').click()); await sleep(200);
    await openBox(); const c = await boxState();
    return a.value === '' && a.focus && c.value === '' && c.focus; });
  for (const [bad, re] of [['ftp://files.example.com/x', /http:\/\/ or https:\/\//], ['javascript:alert(1)', /http:\/\/ or https:\/\//], ['not a link', /no spaces/], ['hello', /doesn’t look like a web address/]]) {
    await check(`A wrong address (“${bad}”) is refused with a clear message, the box stays open, nothing is added`, async () => {
      await p.evaluate(() => { const i = document.querySelector('.modal input'); i.value = ''; i.focus(); }); await p.keyboard.type(bad); await p.keyboard.press('Enter'); await sleep(200);
      const s = await boxState(); if (!s || !re.test(s.err)) throw new Error(JSON.stringify(s));
      return (await p.evaluate(() => Object.keys(S.cards).length)) === n0; });
  }
  await check('The message goes away as you fix the address; “example.org/…” gets https:// and is added', async () => {
    if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, 'links-1-wrong.png') }); }
    await p.evaluate(() => { const i = document.querySelector('.modal input'); i.select(); }); await p.keyboard.type('www.example-shop.co.uk/blog/my-first-trip_to-norway.html?x=1');
    const cleared = await boxState(); await p.keyboard.press('Enter'); await sleep(1500);
    const c = await p.evaluate(() => { const c = S.cards[selected]; return c && { url: c.url, title: c.title }; });
    if (!c || c.url !== 'https://www.example-shop.co.uk/blog/my-first-trip_to-norway.html?x=1') throw new Error(JSON.stringify(c));
    return cleared.err === '' && !(await boxState()); });
  await check('No preview found: the card shows the domain and a readable title from the address, not a grey “Heading”', async () => {
    await sleep(1500);
    const r = await p.evaluate(() => { const id = selected, el = document.querySelector(`.card[data-id="${id}"]`), hd = el.querySelector('.nhead');
      return { title: S.cards[id].title, shown: el.querySelector('.lk-title').textContent, top: el.querySelector('.lk-top span').textContent, headingVisible: !!(hd && hd.offsetParent) }; });
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'links-2-card.png') });
    if (!(r.title === 'My first trip to norway' && r.shown === r.title && r.top === 'example-shop.co.uk' && !r.headingVisible)) throw new Error(JSON.stringify(r)); return true; });
  await check('↻ Preview tries again (shows “Getting…”), then says no preview was found and offers Try again', async () => {
    const id = await p.evaluate(() => selected);
    await p.evaluate(() => { window.__realGet = getPreview; getPreview = u => new Promise(r => setTimeout(() => r(null), 500)); });
    await p.evaluate(id => (document.querySelector(`.card[data-id="${id}"] .ctb .tbmore`).click(), [...document.querySelectorAll('.ctbmenu .mitem')].find(x => /Preview/.test(x.textContent)).click()), id); await sleep(150);
    const busy = await p.evaluate(id => [...document.querySelectorAll(`.card[data-id="${id}"] .ctb button, .card[data-id="${id}"] .lk-wait, .card[data-id="${id}"] .lk-status`)].some(x => /Getting/.test(x.textContent)), id);
    await sleep(700);
    const t = await p.evaluate(() => document.querySelector('#toast').textContent);
    if (!(busy && /No preview found/.test(t) && /Try again/.test(t))) throw new Error(JSON.stringify({ busy, t })); return true; });
  await check('↻ Preview, when the page does have one: the picture, description and the page’s own title appear', async () => {
    const id = await p.evaluate(() => selected);
    await p.evaluate(() => { getPreview = async () => ({ title: 'My First Trip to Norway — Example Shop', desc: 'Fjords and ferries.', img: 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==' }); });
    await p.evaluate(id => (document.querySelector(`.card[data-id="${id}"] .ctb .tbmore`).click(), [...document.querySelectorAll('.ctbmenu .mitem')].find(x => /Preview/.test(x.textContent)).click()), id); await sleep(500);
    const r = await p.evaluate(id => { const el = document.querySelector(`.card[data-id="${id}"]`); return { img: !!el.querySelector('.lk-img'), desc: (el.querySelector('.lk-desc') || {}).textContent, title: el.querySelector('.lk-title').textContent }; }, id);
    await p.evaluate(() => { getPreview = window.__realGet; });
    if (!(r.img && r.desc === 'Fjords and ferries.' && r.title === 'My First Trip to Norway — Example Shop')) throw new Error(JSON.stringify(r)); return true; });
  await check('Rename changes the title shown on the card', async () => {
    const id = await p.evaluate(() => selected);
    await p.evaluate(id => { select(id); }, id); await sleep(200);
    const bb = await p.evaluate(id => { document.querySelector(`.card[data-id="${id}"] .ctb .tbmore`).click(); const x = [...document.querySelectorAll('.ctbmenu .mitem')].find(x => /Rename/.test(x.textContent)); /* #91: in ··· */ const r = x.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, id);
    await p.mouse.click(bb.x, bb.y); await sleep(300);
    await p.evaluate(() => document.querySelector('.modal input').select()); await p.keyboard.type('Norway notes'); await p.keyboard.press('Enter'); await sleep(300);
    return p.evaluate(id => document.querySelector(`.card[data-id="${id}"] .lk-title`).textContent === 'Norway notes', id); });
  await check('The starter link card no longer overlaps the Welcome note', async () => p.evaluate(() => { const rs = children('home').filter(c => ['note', 'link'].includes(c.type) && c.created && (c.text || '').length).map(c => rectOf(c.id)).filter(Boolean); const link = children('home').find(c => c.url === 'https://developer.mozilla.org/'); if (!link) return true; const a = rectOf(link.id); return !children('home').some(c => c.id !== link.id && c.type === 'note' && (r => r && a.x < r.x + r.w && r.x < a.x + a.w && a.y < r.y + r.h && r.y < a.y + a.h)(rectOf(c.id))); }));
  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
