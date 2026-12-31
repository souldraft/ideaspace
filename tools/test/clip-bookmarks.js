// #171: Add bookmarks to a board (extension 1.4.0), in real Chrome with real bookmarks. The browser's own question ("read and
// change your bookmarks") can't be answered by a test: one run has the permission, the other one shows the page before it.
// Usage: node test/clip-bookmarks.js [appUrl] [shotDir]
const K = require('./clip-kit.js'), { sleep, until, look, press, view } = K, fs = require('fs'), path = require('path');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3], results = [];
const check = async (name, fn) => { try { const r = await fn(); results.push([r !== false, name, JSON.stringify(r)]); } catch (e) { results.push([false, name, String(e.message).slice(0, 400)]); } };
const want = (v, why) => { if (!v) throw new Error(typeof why === 'string' ? why : JSON.stringify(why)); return true; };
(async () => {
  const s = await K.site(), x = await K.launch(APP, { allow: ['bookmarks'] }), { b, w, id, ext } = x, errors = [];
  const shot = async (p, n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n + '.png') }); } };
  const asked = []; // every address Ideaspace or the extension asks for
  b.on('targetcreated', async t => { try { const p = await t.page(); if (p) p.on('request', r => asked.push(r.url() + ' <- ' + p.url())); } catch { /* not a page */ } });
  const app = async (fn, ...a) => { const p = await b.newPage(); await p.evaluateOnNewDocument(() => { for (const k of ['saveme.seenHowTo', 'ideaspace.seenStart', 'ideaspace.tourDone']) localStorage.setItem(k, '1'); }); await p.goto(APP); await p.waitForFunction(() => typeof started !== 'undefined' && started, { timeout: 30000 }); const r = await p.evaluate(fn, ...a); await p.close(); return r; };
  const told = l => l.filter(u => /microlink/.test(u) && /example/.test(u.split(' <- ')[0])); // the starter board's own example link may ask
  const openIt = async () => { const p = await b.newPage(); p.on('pageerror', e => errors.push(e.message)); await p.goto(`chrome-extension://${id}/bookmarks.html`); await p.bringToFront(); return p; };
  const text = (p, sel) => p.$eval(sel, e => e.textContent), tick = (p, t) => p.evaluate(t => { const r = [...document.querySelectorAll('.row')].find(r => r.querySelector('.t').textContent === t); r.querySelector('input').click(); }, t);
  const ready = p => until(() => p.evaluate(() => document.querySelectorAll('#board option').length > 2 && !document.getElementById('say').textContent), 25000);
  const said = (p, re) => until(async () => { const t = await text(p, '#say'); return re.test(t) && t; }, 25000);

  await w.evaluate(async () => {
    const bar = '1', trip = await chrome.bookmarks.create({ parentId: bar, title: 'Trip' }), far = await chrome.bookmarks.create({ parentId: trip.id, title: 'Far away' });
    const add = (parentId, title, url) => chrome.bookmarks.create({ parentId, title, url });
    await add(trip.id, 'Tide tables', 'https://example.com/tides'); await add(trip.id, 'Ferry times', 'https://example.com/ferry?utm_source=x'); await add(trip.id, '<img src=x onerror=alert(1)>', 'https://example.com/odd');
    await add(far.id, 'Old lighthouse with a very long name that goes on and on until it does not fit on one line of the list any more, not even on a wide screen', 'https://example.org/light');
    await add(bar, 'Clip button', 'javascript:alert(1)'); await add(bar, 'Settings', 'chrome://settings/'); await add(bar, '', 'https://example.net/no-name'); await chrome.bookmarks.create({ parentId: bar, title: 'Empty folder' });
    const many = await chrome.bookmarks.create({ parentId: '2', title: 'Many' }); for (let i = 0; i < 520; i++) await add(many.id, 'Page ' + i + (i % 7 ? '' : ' with a really long name'.repeat(12)), 'https://many.example/' + i);
  });
  const board = await app(async () => { const n = makeCard('board', firstSpace(), { title: 'Trip board' }); makeCard('note', n.id, { x: 60, y: 60, w: 300, text: ('A tall note. '.repeat(12) + '\n').repeat(9) }); makeCard('link', n.id, { x: 500, y: 60, url: 'https://www.example.com/ferry/', title: 'Ferry, already here', pv: 1 }); await saveNow(); await new Promise(r => setTimeout(r, 600)); return n.id; });

  let p = await openIt(); await ready(p);
  await check('The list: folders with a count; the first is open; bookmarklets, browser pages and empty folders are left out; names are plain text', async () => {
    const r = await p.evaluate(() => ({ rows: [...document.querySelectorAll('.row')].map(r => r.querySelector('.t').textContent + '|' + r.querySelector('.h').textContent), img: document.querySelectorAll('#tree img').length, add: document.getElementById('add').disabled })); await shot(p, 'marks-light');
    const all = r.rows.join('\n'); return want(/Trip\|4/.test(all) && /example\.net\|example\.net/.test(all) && !/Clip button|Settings|Empty folder/.test(all) && !r.img && r.add, r); });
  await check('A folder ticks everything inside, also in folders in it; one off makes it half ticked; the button counts', async () => {
    await tick(p, 'Trip'); const a = await text(p, '#add'); await p.click('[aria-label="Open folder Trip"]'); await tick(p, 'Tide tables'); const r = await p.evaluate(() => { const f = [...document.querySelectorAll('.row.folder')].find(r => r.querySelector('.t').textContent === 'Trip').querySelector('input'); return { half: f.indeterminate, on: f.checked, add: document.getElementById('add').textContent }; });
    await tick(p, 'Tide tables'); await shot(p, 'marks-open'); return want(a === 'Add 4 bookmarks' && r.half && !r.on && r.add === 'Add 3 bookmarks' && await text(p, '#add') === 'Add 4 bookmarks', { a, r }); });
  await check('Search finds by name and address; ticks stay; nothing found says so', async () => {
    await p.type('#find', 'light example.org'); const a = await p.evaluate(() => [...document.querySelectorAll('.row')].map(r => r.querySelector('input').checked + r.querySelector('.h').textContent)); await p.$eval('#find', e => { e.value = 'zzzz'; e.dispatchEvent(new Event('input')); }); const none = await text(p, '#tree'); await p.$eval('#find', e => { e.value = ''; e.dispatchEvent(new Event('input')); });
    return want(a.length === 1 && a[0] === 'trueexample.org' && /No bookmark/.test(none) && await text(p, '#add') === 'Add 4 bookmarks', { a, none }); });
  await check('Add: 3 link cards on the chosen board; the page that is there already is left out', async () => {
    await p.select('#board', board); await p.click('#add'); const t = await said(p, /Added|couldn/); await shot(p, 'marks-added');
    const c = await app(id => Object.values(S.cards).filter(c => c.board === id && c.type === 'link' && !c.trashed).map(c => ({ t: c.title, u: c.url, pv: c.pv })), board);
    return want(/^Added 3 to Trip board\. 1 was left out/.test(t) && c.length === 4 && c.every(x => x.pv) && c.some(x => x.t === '<img src=x onerror=alert(1)>') && await text(p, '#add') === 'Add', { t, c }); });
  await check('On the board they cover nothing, and no preview service hears about them', async () => {
    const q = await b.newPage(), urls = []; q.on('request', r => urls.push(r.url())); await q.goto(APP + '#b=' + board); await q.waitForFunction(() => typeof started !== 'undefined' && started, { timeout: 30000 }); await sleep(2500);
    const r = await q.evaluate(id => { if (cur !== id) openBoard(id); const R = children(id).map(c => ({ t: (c.title || c.text || '').slice(0, 20), b: ensureCardEl(c.id).getBoundingClientRect() })), hit = []; for (let i = 0; i < R.length; i++) for (let j = 0; j < i; j++) { const a = R[i].b, z = R[j].b; if (a.left < z.right - 1 && z.left < a.right - 1 && a.top < z.bottom - 1 && z.top < a.bottom - 1) hit.push([R[i].t, R[j].t]); } return { n: R.length, hit, h: R.map(x => Math.round(x.b.height)) }; }, board); await shot(q, 'marks-board'); await q.close();
    return want(r.n === 5 && !r.hit.length && !told([...urls, ...asked]).length, { r, out: told([...urls, ...asked]) }); });
  await check('Undo puts them in the Trash; the card that was there stays', async () => {
    await p.evaluate(() => [...document.querySelectorAll('#say button')].find(x => x.textContent === 'Undo').click()); const t = await said(p, /Taken back|can/); const n = await app(id => ({ on: children(id).filter(c => c.type === 'link').map(c => c.title), bin: Object.values(S.cards).filter(c => c.board === id && c.trashed).length }), board);
    return want(/Taken back/.test(t) && n.on.length === 1 && n.on[0] === 'Ferry, already here' && n.bin === 3, { t, n }); });
  await check('More than 500 at once is stopped with a reason; 500 at once work, without covering each other', async () => {
    const unfold = t => p.evaluate(t => document.querySelector(`[aria-label="Open folder ${t}"]`).click(), t); await unfold('Other bookmarks'); await tick(p, 'Many'); const a = await text(p, '#say'), off = await p.$eval('#add', e => e.disabled); await p.click('#none'); await unfold('Many');
    await p.evaluate(() => { const r = [...document.querySelectorAll('[data-id]')].filter(i => /^Page /.test(i.parentNode.querySelector('.t').textContent)).slice(0, 500); for (const i of r) { i.checked = true; i.dispatchEvent(new Event('change')); } });
    await p.select('#board', '+new'); const noName = await p.$eval('#add', e => e.disabled); await p.type('#newName', 'Reading pile'); const t0 = Date.now(); await p.keyboard.press('Enter'); const t = await said(p, /Added|couldn|Not saved/), ms = Date.now() - t0;
    const r = await app(() => { const n = Object.values(S.cards).find(c => c.type === 'board' && c.title === 'Reading pile'), k = children(n.id), at = new Set(k.map(c => c.x + ',' + c.y)); return { n: k.length, spots: at.size }; });
    const q = await b.newPage(), urls = []; q.on('request', r => urls.push(r.url())); await q.goto(APP); await q.waitForFunction(() => typeof started !== 'undefined' && started, { timeout: 30000 });
    const hit = await q.evaluate(async () => { const n = Object.values(S.cards).find(c => c.type === 'board' && c.title === 'Reading pile'); openBoard(n.id); await new Promise(r => setTimeout(r, 2500)); const k = children(n.id).sort((a, c) => a.y - c.y || a.x - c.x).slice(0, 60).map(c => ({ x: c.x, y: c.y, h: ensureCardEl(c.id).offsetHeight })); return { tall: Math.max(...k.map(c => c.h)), over: k.filter(a => k.some(c => c.x === a.x && c.y > a.y && a.y + a.h > c.y)).length }; }); await shot(q, 'marks-many'); await q.close();
    want(!hit.over && hit.tall > 200 && !told([...urls, ...asked]).length, { hit, out: told([...urls, ...asked]).slice(0, 3) });
    return want(/520 are ticked/.test(a) && off && noName && /^Added 500 to Reading pile/.test(t) && r.n === 500 && r.spots === 500, { a, off, noName, t, r, ms }); });
  await check('Dark mode and a narrow window: nothing sticks out', async () => {
    await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]); await p.setViewport({ width: 400, height: 700 }); await sleep(200); await p.evaluate(() => scrollTo(0, 0)); await shot(p, 'marks-dark'); const r = await p.evaluate(() => ({ w: document.documentElement.scrollWidth, i: innerWidth })); return want(r.w <= r.i, r); });
  await p.close();
  await check('The panel has “Add bookmarks to a board…”, which opens the page and closes the panel', async () => {
    const q = await b.newPage(); await q.goto(s.at + '/'); await q.bringToFront(); await ext.triggerAction(q); await until(async () => { const v = await view(q); return v && v.save; }); await sleep(300); await shot(q, 'marks-panel'); await press(q, '.marks');
    const t = await b.waitForTarget(t => /bookmarks\.html/.test(t.url()), { timeout: 6000 }); await (await t.page()).close(); await q.bringToFront(); const gone = await until(async () => !(await view(q))); await q.close(); return want(gone, 'the panel stayed'); });
  await x.close();

  const y = await K.launch(APP); // not allowed yet
  await check('Before you allow it, the page says why it asks and lists nothing; the extension can’t see bookmarks', async () => {
    const q = await y.b.newPage(); q.on('pageerror', e => errors.push(e.message)); await q.goto(`chrome-extension://${y.id}/bookmarks.html`); await until(() => q.$eval('#gate', e => !e.hidden)); await shot(q, 'marks-ask'); const r = await q.evaluate(() => ({ gate: !document.getElementById('gate').hidden, main: document.getElementById('main').hidden, api: !!chrome.bookmarks, btn: document.getElementById('allow').textContent }));
    return want(r.gate && r.main && !r.api && r.btn === 'Show my bookmarks' && !await y.w.evaluate(() => !!chrome.bookmarks), r); });
  await y.close(); s.close();
  await check('No errors on the page', async () => want(!errors.length, errors));
  results.forEach(([ok, n, why]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (ok ? '' : '  →  ' + why))); const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
