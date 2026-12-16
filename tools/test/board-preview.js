// #62: board cards preview their contents. Usage: node test/board-preview.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = [], net = []; p.on('pageerror', e => errors.push(e.message));
  await p.setRequestInterception(true); p.on('request', r => { const u = r.url(); if (/^(http:\/\/localhost|data:|blob:)/.test(u)) r.continue(); else { net.push(u); r.abort(); } });
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.previews', 'off'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const ids = await p.evaluate(png => {
    const full = makeCard('board', cur, { x: 2400, y: 200, title: 'Full board', icon: '🌿', color: '#DDEAD2' }), empty = makeCard('board', cur, { x: 2700, y: 200, title: 'Empty board', icon: '📦', color: '#F5DCD3' });
    // made in a scrambled order; reading order is top-to-bottom, then left-to-right
    const t = makeCard('todo', full.id, { x: 400, y: 400, title: 'Jobs', items: [{ id: 'a', t: 'one', d: true }, { id: 'b', t: 'two', d: false }] });
    const n = makeCard('note', full.id, { x: 40, y: 40, text: 'First line here\nsecond line' });
    const l = makeCard('link', full.id, { x: 400, y: 40, url: 'https://example.org/page', title: 'Example page' });
    const i = makeCard('image', full.id, { x: 40, y: 400, src: png });
    const sub = makeCard('board', full.id, { x: 40, y: 900, title: 'Inner' });
    save(); render(); return { full: full.id, empty: empty.id, n: n.id, order: ['note', 'link', 'image', 'todo'] };
  }, PNG);
  await p.evaluate(id => document.querySelector(`.card[data-id="${id}"]`).scrollIntoView({ block: 'center', inline: 'center' }), ids.full); await sleep(500);
  const minis = id => p.evaluate(id => { const c = document.querySelector(`.card[data-id="${id}"]`); return { kinds: [...c.querySelectorAll('.bpv .mini')].map(m => m.dataset.kind), text: c.querySelector('.bpv') && c.querySelector('.bpv').textContent, badge: c.querySelector('.bpv-badge') && c.querySelector('.bpv-badge').textContent, empty: !!c.querySelector('.bpv.empty'), img: !!c.querySelector('.bpv .mini img'), oldTile: !!c.querySelector('.tile:not(.bpv)') }; }, id);
  await check('A board with 5 cards shows exactly 4 minis in reading order (note, link, image, to-do), with the emoji badge', async () => {
    const r = await minis(ids.full); if (!(JSON.stringify(r.kinds) === JSON.stringify(ids.order) && /First line here/.test(r.text) && !/second line/.test(r.text) && r.badge === '🌿' && r.img)) throw new Error(JSON.stringify(r)); return true; });
  await check('An empty board shows the dashed outline and “Empty board”', async () => {
    const r = await p.evaluate(id => { const t = document.querySelector(`.card[data-id="${id}"] .bpv`); const cs = t && getComputedStyle(t); return t && { empty: t.classList.contains('empty'), text: t.textContent, border: cs.borderTopStyle }; }, ids.empty);
    if (!(r && r.empty && /Empty board/.test(r.text) && r.border === 'dashed')) throw new Error(JSON.stringify(r)); return true; });
  await check('Clicking the preview still opens the board', async () => {
    await p.click(`.card[data-id="${ids.full}"] .bpv`); await sleep(500); const at = await p.evaluate(() => cur); return at === ids.full; });
  await check('Editing a note inside updates the preview after going back', async () => {
    await p.evaluate(id => { S.cards[id].text = 'Changed words'; save(); }, ids.n);
    await p.evaluate(id => openBoard(S.cards[id].board), ids.full); await sleep(500);
    await p.evaluate(id => document.querySelector(`.card[data-id="${id}"]`).scrollIntoView({ block: 'center', inline: 'center' }), ids.full); await sleep(300);
    const r = await minis(ids.full); if (!/Changed words/.test(r.text)) throw new Error(JSON.stringify(r)); return true; });
  await check('Previews fetch nothing from the web (link minis show a letter, not a favicon)', async () => {
    // only the parent board is shown (its link cards live inside the board, which this check does not open)
    await sleep(800); net.length = 0; await p.evaluate(() => { BPV_CACHE.clear(); render(); }); await sleep(800);
    const r = await p.evaluate(id => { const m = document.querySelector(`.card[data-id="${id}"] .mini[data-kind="link"]`); return m && m.textContent; }, ids.full);
    const mine = net.filter(u => /example\.org/.test(u)); // the link inside the previewed board; the home board's own link cards load as before
    if (mine.length || !/^E/.test(r || '')) throw new Error(JSON.stringify({ mine, r })); return true; });
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  await b.close(); process.exit(results.every(r => r[0]) ? 0 : 1);
})();
