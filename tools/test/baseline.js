// Ideaspace baseline checklist: drives the real app in headless Chrome and reports PASS / FAIL per item.
// Usage:  node test/baseline.js [appUrl]        (default http://localhost:8765/app/)
//         CHROME=path/to/chrome.exe to choose the browser.
// Serve the repo first, for example:  python -m http.server 8765   (from the repo root)
const path = require('path'), fs = require('fs'), os = require('os');
const puppeteer = require('puppeteer-core');

const APP = process.argv[2] || 'http://localhost:8765/app/';
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'ideaspace-baseline-'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-first-run'] });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|favicon|ERR_|net::/.test(m.text())) errors.push(m.text()); });
  await page.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); window.print = () => { window.__printed = (window.__printed || 0) + 1; }; });
  await page.setViewport({ width: 1400, height: 860 });
  const cdp = await page.createCDPSession();
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: OUT });
  const downloads = () => fs.readdirSync(OUT).filter(f => !f.endsWith('.crdownload'));
  const waitDownload = async (before, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { const now = downloads(); if (now.length > before.length) return now.find(f => !before.includes(f)); await sleep(150); } return null; };

  const check = async (name, fn) => {
    const before = errors.length;
    try {
      const r = await fn();
      const ok = r !== false && errors.length === before;
      results.push([ok, name, ok ? '' : (r === false ? 'check returned false' : errors.slice(before).join(' | '))]);
    } catch (e) { results.push([false, name, String(e && e.message || e).slice(0, 200)]); }
  };
  const ev = (fn, ...a) => page.evaluate(fn, ...a);

  const helpers = () => ev(() => { window.mk = (t, x, y, p = {}) => { const c = makeCard(t, cur, Object.assign({ x, y }, p)); save(); render(); return c.id; }; });
  await page.goto(APP, { waitUntil: 'load' }); await page.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500); await helpers();
  await ev(async () => { const b = makeCard('board', cur, { title: 'Baseline' }); save(); openBoard(b.id); await new Promise(r => setTimeout(r, 300)); });

  await check('1. Create every card type', () => ev(() => {
    const ids = [];
    ids.push(mk('note', 100, 100, { text: 'Note card' }));
    ids.push(mk('link', 400, 100, { url: 'https://example.com/', title: 'Example' }));
    ids.push(mk('todo', 700, 100, { title: 'List', items: [{ id: uid(), t: 'one', d: false }] }));
    ids.push(mk('image', 100, 400, { src: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' }));
    ids.push(mk('board', 400, 400, { title: 'Inner' }));
    ['rect', 'diamond', 'ellipse', 'text'].forEach((k, i) => ids.push(mk('shape', 100 + i * 230, 700, { kind: k, text: k })));
    makeCard('draw', cur, { x: 700, y: 400, w: 100, vw: 100, vh: 60, color: '#1e1e1e', size: 3, pts: [[0, 0], [50, 30], [100, 60]] });
    newSlide();
    save(); render();
    const types = new Set(children(cur).map(c => c.type + (c.kind ? ':' + c.kind : '')));
    return ['note', 'link', 'todo', 'image', 'board', 'shape:rect', 'shape:diamond', 'shape:ellipse', 'shape:text', 'draw', 'frame'].every(t => [...types].some(x => x === t || x.startsWith(t)))
      && document.querySelectorAll('#canvas .card').length >= 11;
  }));

  await check('2. Connect cards (lines, label, styles, bend)', () => ev(() => {
    const notes = children(cur).filter(c => c.type === 'note');
    const a = notes[0].id, b = mk('note', 500, 300, { text: 'Second' });
    const k = addConn(a, b); S.conns[k].label = 'leads to'; S.conns[k].elbow = true; save(); drawConns();
    const k2 = addConn(b, children(cur).find(c => c.type === 'todo').id, { straight: true, bend: { dx: 20, dy: 10 } }); save(); drawConns();
    return document.querySelectorAll('.conn').length >= 2 && !!document.querySelector('.conn .ln');
  }));

  await check('3. Auto-arrange (both, right, down)', () => ev(() => {
    const root = mk('note', 900, 500, { text: 'Root' });
    for (let i = 0; i < 4; i++) addConn(root, mk('note', 900 + i * 40, 650, { text: 'Child ' + i }), { head: 'none' });
    const pos = () => JSON.stringify(children(cur).filter(c => c.type === 'note').map(c => [c.x, c.y]));
    const p0 = pos(); arrangeMap(root, 'both'); const p1 = pos(); arrangeMap(root, 'right'); const p2 = pos(); arrangeMap(root, 'down'); const p3 = pos();
    return p0 !== p1 && p1 !== p2 && p2 !== p3;
  }));

  await check('4. Groups and lock', () => ev(() => {
    msel = new Set(children(cur).filter(c => c.type === 'note').slice(0, 2).map(c => c.id)); applyMsel();
    const before = new Set(children(cur).filter(c => c.kind === 'group').map(c => c.id));
    groupSelection();
    const g = children(cur).find(c => c.kind === 'group' && !before.has(c.id)); if (!g) return false;
    g.title = 'Phase 1'; save();
    const lockId = children(cur).find(c => c.type === 'todo').id; lockMany([lockId]);
    const locked = S.cards[lockId].locked === true;
    trashCard(lockId); const stillThere = !S.cards[lockId].trashed;
    ungroup(g); return locked && stillThere && !children(cur).some(c => c.id === g.id);
  }));

  await check('5. Undo and redo', () => ev(async () => {
    checkpoint(); const n0 = children(cur).length;
    mk('note', 50, 50, { text: 'undo me' }); checkpoint(); const n1 = children(cur).length;
    const settle = async want => { for (let i = 0; i < 40 && children(cur).length !== want; i++) await new Promise(r => setTimeout(r, 50)); return children(cur).length; }; // up to 2 s on a busy machine
    undo(); const n2 = await settle(n0);
    redo(); const n3 = await settle(n1);
    return n1 === n0 + 1 && n2 === n0 && n3 === n1;
  }));

  const exportCheck = (name, fn, ext) => check(name, async () => {
    const before = downloads(); await ev(fn); const f = await waitDownload(before);
    return !!f && f.toLowerCase().endsWith(ext) && fs.statSync(path.join(OUT, f)).size > 50;
  });
  await check('6a. Export PDF (slides, print view)', async () => { await ev(() => { window.__printed = 0; printSlides(slidesFor ? slidesFor() : framesOf(cur)); }); await sleep(800); return ev(() => window.__printed >= 1); });
  await exportCheck('6b. Export PNG', () => exportPicture('png', 1), '.png');
  await exportCheck('6c. Export SVG', () => exportPicture('svg', 1), '.svg');
  await exportCheck('6d. Export Word', async () => downloadBlob(await toDocx(docBlocks(cur, true)), safeName(boardTitle(cur)) + '.docx'), '.docx');
  await exportCheck('6e. Export web page', async () => downloadBlob(new Blob([await toHtmlDoc(docBlocks(cur, true))], { type: 'text/html' }), safeName(boardTitle(cur)) + '.html'), '.html');
  await exportCheck('6f. Export Markdown', () => downloadBlob(new Blob([toMarkdown(docBlocks(cur, true))], { type: 'text/markdown' }), safeName(boardTitle(cur)) + '.md'), '.md');
  await exportCheck('6g. Export text', () => downloadBlob(new Blob([toText(docBlocks(cur, true))], { type: 'text/plain' }), safeName(boardTitle(cur)) + '.txt'), '.txt');

  await check('7. Backup export and import round trip', async () => {
    const before = downloads(); await ev(() => exportData()); const f = await waitDownload(before); if (!f) return false;
    const want = await ev(() => Object.keys(S.cards).length);
    await ev(() => { window.confirm = () => true; });
    const input = await page.$('#importIn'); await input.uploadFile(path.join(OUT, f)); await sleep(1200);
    return (await ev(() => Object.keys(S.cards).length)) === want;
  });

  await check('8. Share link round trip', async () => {
    await ev(() => shareBoard()); await sleep(900);
    const url = await page.$eval('.modal input.inp', e => e.value);
    await ev(() => document.querySelectorAll('.modal-bg').forEach(m => m.remove()));
    const n0 = await ev(() => Object.keys(S.cards).length);
    await ev(u => { location.hash = u.split('#')[1]; }, url); await sleep(1300);
    await ev(() => [...document.querySelectorAll('.modal .btn')].find(b => /Add to my/.test(b.textContent)).click()); await sleep(900);
    return (await ev(() => Object.keys(S.cards).length)) > n0;
  });

  await check('9. Slides tool here: a new frame is a group; ▶ Present shows a board without a deck', async () => {
    await ev(() => { const b = makeCard('board', curSpace, { title: 'Slides test' }); save(); openBoard(b.id); makeCard('note', cur, { x: 100, y: 100, text: 'Present me' }); save(); render(); }); await sleep(400);
    const ok1 = await ev(() => { if (!SLIDES_TOOL) return true; newSlide(); return framesOf(cur).length === 0 && children(cur).some(c => c.kind === 'group'); });
    await ev(() => presentBoard()); await sleep(500);
    await ev(() => { const w = document.querySelector('.modal .linkbtn'); if (w) w.click(); }); await sleep(800); // #25: no frames → a friendly screen; “Present the whole board instead”
    await page.keyboard.press('ArrowRight'); await sleep(400); await page.keyboard.press('g'); await sleep(300);
    const grid = await ev(() => !!document.querySelector('.pgrid'));
    await page.keyboard.press('Escape'); await sleep(200); await page.keyboard.press('Escape'); await sleep(400);
    return ok1 && grid && await ev(() => !document.querySelector('#present'));
  });

  await check('10. Find, palette, tags, minimap, style, smart paste', async () => {
    await ev(() => { mk('note', 80, 80, { text: 'alpha #tagx' }); mk('note', 380, 80, { text: 'no tag here' }); });
    await page.keyboard.down('Control'); await page.keyboard.press('f'); await page.keyboard.up('Control'); await sleep(150); await page.keyboard.type('alpha'); await sleep(300);
    const find = await ev(() => /1 of/.test((document.querySelector('.fcnt') || {}).textContent || '')); await page.keyboard.press('Escape');
    await page.keyboard.down('Control'); await page.keyboard.press('k'); await page.keyboard.up('Control'); await sleep(200);
    const pal = await ev(() => document.querySelectorAll('.pitem2').length > 10); await page.keyboard.press('Escape');
    const tags = await ev(() => { tagFilter = 'tagx'; applyTagFilter(); const n = document.querySelectorAll('.card.dim').length; tagFilter = null; applyTagFilter(); return n > 0; });
    const mm = await ev(() => { toggleMinimap(true); const on = !!document.querySelector('#minimap:not([hidden])'); toggleMinimap(false); return on; });
    const style = await ev(() => { const id = children(cur).find(c => c.type === 'note').id; select(id); const none = !document.querySelector('#stylePanel'); openStyle(id); return none && !!document.querySelector('#stylePanel:not([hidden])'); });
    const paste = await ev(() => { const n = children(cur).length; addFromText('- one\n- two'); return children(cur).length > n && children(cur).some(c => c.type === 'todo'); });
    const parts = { find, pal, tags, mm, style, paste }; const bad = Object.keys(parts).filter(k => !parts[k]);
    if (bad.length) throw new Error('failed parts: ' + bad.join(', '));
    return true;
  });

  await check('11. Dark mode and canvas background', () => ev(() => {
    toggleTheme(true); const d = document.body.classList.contains('dark'); toggleTheme(false);
    S.boardBg[cur] = { color: 'blue', pat: 'grid' }; applyCanvasBg(); const bg = canvas().dataset.pat === 'grid';
    return d && !document.body.classList.contains('dark') && bg;
  }));

  await check('12. Templates (built-in and your own)', () => ev(() => {
    const n = Object.keys(S.cards).length; useTemplate(TEMPLATES[0]); const n1 = Object.keys(S.cards).length;
    const g = makeCard('frame', cur, { kind: 'group', title: 'G', x: 0, y: 0, w: 400, h: 300 }); makeCard('note', cur, { x: 40, y: 40, text: 'in group' }); render();
    saveGroupTemplate(g); const t = S.myTemplates[S.myTemplates.length - 1]; const n2 = Object.keys(S.cards).length; useGroupTemplate(t);
    return n1 > n && Object.keys(S.cards).length > n2;
  }));

  await check('13. Offline: reload without network, the app opens and saves', async () => {
    // The app registers its offline worker on https only; localhost is also a secure context, so register it here.
    await ev(async () => { await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; });
    await page.reload({ waitUntil: 'load' }); await sleep(1500); await helpers(); // the service worker now controls the page
    const ctl = await ev(() => !!navigator.serviceWorker.controller);
    await page.setOfflineMode(true);
    await page.reload({ waitUntil: 'load' }).catch(() => {}); await sleep(2500); await helpers();
    const ok = await ev(async () => { const n = Object.keys(S.cards).length; mk('note', 30, 30, { text: 'offline note' }); await saveNow(); return Object.keys(S.cards).length === n + 1 && !!document.querySelector('#canvas'); });
    await page.setOfflineMode(false);
    return ctl && ok;
  });

  await check('15. No console errors during the whole run', () => errors.length === 0);

  await browser.close();
  const pad = s => (s + ' '.repeat(60)).slice(0, 60);
  console.log('\nIdeaspace baseline checklist — ' + APP);
  results.forEach(([ok, name, why]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + pad(name) + (why ? '  ' + why : '')));
  const failed = results.filter(r => !r[0]).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed. (14. Windows app self-test runs separately: python desktop/Ideaspace.py --selftest)`);
  fs.rmSync(OUT, { recursive: true, force: true });
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
