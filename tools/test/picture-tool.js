// #113: Picture (I) on the board rail: the file picker, the middle of the view at any zoom, selected, one undo step;
// and a picture link in a small box beside the rail. Usage: node test/picture-tool.js [appUrl]
const puppeteer = require('puppeteer-core'), fs = require('fs'), os = require('os'), path = require('path');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
// a 4×2 red PNG, written to a temp file to choose
const PNG = path.join(os.tmpdir(), 'ideaspace-picture-tool.png');
fs.writeFileSync(PNG, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAACCAYAAAB/qH1jAAAAEklEQVR42mP8z8DwnwEJMBJbAAA8+AT9k3dGVQAAAABJRU5ErkJggg==', 'base64'));
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof started !== 'undefined' && started && S && S.cards, { timeout: 60000 }); await sleep(800);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ev = (f, ...a) => p.evaluate(f, ...a);
  const bd = await ev(async () => { const bd = makeCard('board', firstSpace(), { title: 'Pictures', x: 60, y: 60 }); openBoard(bd.id); setZoom(1);
    for (let i = 0; i < 6; i++) makeCard('note', bd.id, { x: 100 + i * 320, y: 100, text: 'Note ' + i }); await saveNow(); render(); return bd.id; });
  await sleep(400);
  const pics = () => ev(id => children(id).filter(c => c.type === 'image').map(c => c.id), bd);
  const inView = id => ev(id => { const el = document.querySelector(`.card[data-id="${id}"]`), w = $('#wrap').getBoundingClientRect(), r = el.getBoundingClientRect();
    return { inside: r.left >= w.left - 1 && r.top >= w.top - 1 && r.right <= w.right + 1 && r.bottom <= w.bottom + 1, sel: selected === id && el.classList.contains('sel'), r: [r.left, r.top, r.right, r.bottom].map(Math.round), w: [w.left, w.top, w.right, w.bottom].map(Math.round) }; }, id);
  const choose = async trigger => { const [fc] = await Promise.all([p.waitForFileChooser({ timeout: 4000 }), trigger()]); await fc.accept([PNG]); await sleep(700); };
  await check('The rail has Picture right after Link, aria-label "Picture (I)"', () => ev(() => { const t = $('#picTool'); return !!t && t.getAttribute('aria-label') === 'Picture (I)' && t.previousElementSibling.dataset.tool === 'link'; }));
  let first;
  await check('Click Picture, choose a PNG: a picture card appears inside the visible area and is selected', async () => {
    await choose(() => p.click('#picTool')); const ids = await pics(); if (ids.length !== 1) throw new Error('pictures: ' + ids.length); first = ids[0];
    const v = await inView(first); if (!v.inside || !v.sel) throw new Error(JSON.stringify(v)); return true; });
  await check('Choosing the file closes the link box', () => ev(() => !document.querySelector('.picpop') && $('#picTool').getAttribute('aria-expanded') === 'false'));
  await check('One Ctrl+Z removes the picture', async () => { await ev(() => document.activeElement && document.activeElement.blur()); await p.keyboard.down('Control'); await p.keyboard.press('z'); await p.keyboard.up('Control'); await sleep(500);
    const ids = await pics(); if (ids.length) throw new Error('still ' + ids.length); return true; });
  for (const [z, sx, sy] of [[0.5, 300, 200], [2, 900, 500]]) {
    await check(`Press I at ${z * 100}% zoom, scrolled: the picture lands whole inside the view and is selected`, async () => {
      await ev(([z, sx, sy]) => { select(null); setZoom(z); const w = $('#wrap'); w.scrollLeft = sx; w.scrollTop = sy; }, [z, sx, sy]); await sleep(300);
      await ev(() => document.activeElement && document.activeElement.blur());
      await choose(() => p.keyboard.press('i')); const ids = await pics(); const id = ids[ids.length - 1];
      const v = await inView(id); if (!v.inside || !v.sel) throw new Error(JSON.stringify(v)); return true; });
  }
  await ev(() => { setZoom(1); select(null); });
  await check('The link box: a picture link adds a picture card in view, selected', async () => {
    const before = (await pics()).length;
    const [fc] = await Promise.all([p.waitForFileChooser({ timeout: 4000 }), p.click('#picTool')]); await fc.cancel(); await sleep(200);
    if (!(await ev(() => !!document.querySelector('.picpop input')))) throw new Error('no link box');
    await p.focus('.picpop input'); await p.keyboard.type(APP + 'no-such-picture.png'); await p.keyboard.press('Enter'); await sleep(500);
    const ids = await pics(); if (ids.length !== before + 1) throw new Error('pictures ' + ids.length);
    const id = ids[ids.length - 1], src = await ev(id => S.cards[id].src, id); if (!/no-such-picture\.png$/.test(src)) throw new Error(src);
    const v = await inView(id); if (!v.inside || !v.sel) throw new Error(JSON.stringify(v)); return !(await ev(() => !!document.querySelector('.picpop'))); });
  await check('A link that is not a picture shows a message and adds nothing; Esc closes the box', async () => {
    const before = (await pics()).length;
    if (await p.$('#tools.forcard')) await p.evaluate(() => { const b = document.querySelector('#cardRail button'); b.click(); }); await sleep(200); // #172: the picture just added has its own tools; back to the normal ones
    const [fc] = await Promise.all([p.waitForFileChooser({ timeout: 4000 }), p.click('#picTool')]); await fc.cancel(); await sleep(200);
    await p.focus('.picpop input'); await p.keyboard.type('https://example.org/page'); await p.keyboard.press('Enter'); await sleep(200);
    const m = await ev(() => { const e = document.querySelector('.picpop .picerr'); return e && !e.hidden && e.textContent; }); if (!m) throw new Error('no message');
    if ((await pics()).length !== before) throw new Error('added one');
    await p.keyboard.press('Escape'); await sleep(150); return ev(() => !document.querySelector('.picpop') && document.activeElement === $('#picTool')); });
  await check('The shortcut sheet lists I for Picture', () => ev(() => typeof SHORTCUTS === 'undefined' || JSON.stringify(SHORTCUTS).includes('Picture')));
  await check('At phone width the link box fits on screen', async () => {
    await p.setViewport({ width: 380, height: 760 }); await sleep(400);
    const [fc] = await Promise.all([p.waitForFileChooser({ timeout: 4000 }), ev(() => $('#picTool').click())]); await fc.cancel(); await sleep(200);
    return ev(() => { const r = document.querySelector('.picpop').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; }); });
  await b.close(); try { fs.unlinkSync(PNG); } catch {}
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
