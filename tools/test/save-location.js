// Phase 1 tests: where boards are saved. The file pickers are replaced by Chrome's private origin file system
// (real FileSystemFileHandle objects that survive a reload), so every save and read below touches a real file.
// Usage: node test/save-location.js [appUrl] [screenshotDir]
const path = require('path'), fs = require('fs');
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/';
const SHOTS = process.argv[3] || null;
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
  const errors = [];
  const newPage = async (opts = {}) => {
    const p = await browser.newPage();
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|favicon/.test(m.text())) errors.push(m.text()); });
    p.on('dialog', d => d.accept());
    await p.evaluateOnNewDocument(o => {
      localStorage.setItem('saveme.seenHowTo', '1');
      if (o.seenStart) localStorage.setItem('ideaspace.seenStart', '1');
      if (o.noFs) { delete window.showSaveFilePicker; delete window.showOpenFilePicker; window.showSaveFilePicker = undefined; window.showOpenFilePicker = undefined; return; }
      const dir = () => navigator.storage.getDirectory();
      window.showSaveFilePicker = async opt => (await dir()).getFileHandle(window.__saveName || opt.suggestedName, { create: true });
      window.showOpenFilePicker = async () => [await (await dir()).getFileHandle(window.__openName)];
    }, opts);
    await p.setViewport(opts.phone ? { width: 390, height: 800, isMobile: true, hasTouch: true } : { width: 1400, height: 860 });
    await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1400);
    return p;
  };
  const check = async (name, fn) => {
    const before = errors.length;
    try { const r = await fn(); const ok = r !== false && errors.length === before; results.push([ok, name, ok ? '' : r === false ? 'returned false' : errors.slice(before).join(' | ')]); }
    catch (e) { results.push([false, name, String(e && e.message || e).slice(0, 220)]); }
  };
  const shot = async (p, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, name) }); } };
  const readFile = (p, name) => p.evaluate(async n => { const d = await navigator.storage.getDirectory(); return (await (await d.getFileHandle(n)).getFile()).text(); }, name);
  const writeRaw = (p, name, text) => p.evaluate(async (n, t) => { const d = await navigator.storage.getDirectory(); const w = await (await d.getFileHandle(n, { create: true })).createWritable(); await w.write(t); await w.close(); }, name, text);

  let page = await newPage();
  await check('Start screen shows on first run (logo, tagline, notice, 3 buttons, recent list)', () => page.evaluate(() => {
    const s = document.querySelector('#startScreen'); if (!s) return false;
    const t = s.innerText;
    return t.includes(TAGLINE) && t.includes('Saved in this browser. Download a backup any time in Settings.') && s.querySelectorAll('.stbtns .btn').length === 3 && s.querySelectorAll('.strow').length >= 1;
  }));
  await shot(page, 'start-screen.png');
  await check('Esc closes the start screen; the logo opens it again', async () => {
    await page.keyboard.press('Escape'); await sleep(150);
    const gone = await page.evaluate(() => !document.querySelector('#startScreen'));
    await page.click('#logo'); await sleep(200);
    const back = await page.evaluate(() => !!document.querySelector('#startScreen'));
    await page.keyboard.press('Escape');
    return gone && back;
  });

  await check('New board, "this browser only": created, opened, chip says Saved here' /* #107 */, async () => {
    await page.evaluate(() => newBoardDialog()); await sleep(200);
    await shot(page, 'new-board-dialog.png');
    await page.type('.nbdlg input.inp', 'Browser board'); await page.keyboard.press('Enter'); await sleep(500);
    return page.evaluate(() => boardTitle(cur) === 'Browser board' && !fileRootOf(cur) && $('#fileChip').textContent.includes('Saved here'));
  });

  await check('New board, "a file on my device": file written in the board format, chip says Saved to file', async () => {
    await page.evaluate(() => newBoardDialog()); await sleep(200);
    await page.type('.nbdlg input.inp', 'File board');
    await page.click('.nbopt input[value=file]'); await page.evaluate(() => [...document.querySelectorAll('.modal .btn')].find(b => b.textContent === 'Create').click());
    // "saved" must hold for a second: the browser's own save ends a moment after the first write, and the file is then written once more
    await page.waitForFunction(() => { if (FILES.status.get(cur) !== 'saved') { window.__since = 0; return false; } window.__since = window.__since || performance.now(); return performance.now() - window.__since > 1000; }, { timeout: 15000, polling: 50 }).catch(() => {});
    const f = JSON.parse(await readFile(page, 'File board.ideaspace.json'));
    const st = await page.evaluate(() => [boardTitle(cur), FILES.status.get(cur), $('#fileChip').textContent]);
    return f.format === 'ideaspace-board' && f.version === 1 && f.title === 'File board' && st[0] === 'File board' && st[1] === 'saved' && st[2].includes('File board.ideaspace.json'); // autosaving: the chip shows the file's name
  });

  await check('Changes autosave to the file (debounced)', async () => {
    await page.evaluate(() => { makeCard('note', cur, { x: 100, y: 100, text: 'Saved to disk <b>not bold</b>' }); save(); render(); });
    await sleep(1800);
    const f = JSON.parse(await readFile(page, 'File board.ideaspace.json'));
    return f.cards.some(c => c.text === 'Saved to disk <b>not bold</b>');
  });
  await check('HTML in card text stays plain text on screen', () => page.evaluate(() => !document.querySelector('#canvas b') || ![...document.querySelectorAll('#canvas b')].some(b => b.textContent === 'not bold')));

  const fileBoardId = await page.evaluate(() => cur);
  await check('Reload: the board is still linked to its file and saved', async () => {
    await page.reload({ waitUntil: 'load' }); await sleep(1800);
    return page.evaluate(id => FILES.links.has(id) && FILES.status.get(id) === 'saved', fileBoardId);
  });

  await check('Permission needed: chip says so, "Allow saving" asks and then saves', async () => {
    await page.evaluate(() => { const P = FileSystemHandle.prototype; window.__q = P.queryPermission; P.queryPermission = async () => 'prompt'; P.requestPermission = async () => { P.queryPermission = window.__q; return 'granted'; }; });
    await page.evaluate(id => { openBoard(id); makeCard('note', id, { x: 300, y: 300, text: 'needs permission' }); save(); render(); }, fileBoardId);
    await sleep(1500);
    const perm = await page.evaluate(id => FILES.status.get(id) === 'perm' && $('#fileChip').textContent.includes('Needs permission'), fileBoardId);
    await shot(page, 'needs-permission.png');
    await page.click('#fileChip'); await sleep(200);
    await page.evaluate(() => [...document.querySelectorAll('.fmi')].find(b => /Allow saving/.test(b.textContent)).click()); await sleep(1500);
    const f = JSON.parse(await readFile(page, 'File board.ideaspace.json'));
    return perm && f.cards.some(c => c.text === 'needs permission') && await page.evaluate(id => FILES.status.get(id) === 'saved', fileBoardId);
  });

  await check('Write failure: says so, never silent, the change stays in Ideaspace', async () => {
    await page.evaluate(() => { window.__cw = FileSystemFileHandle.prototype.createWritable; FileSystemFileHandle.prototype.createWritable = async () => { throw new DOMException('disk full', 'QuotaExceededError'); }; });
    await page.evaluate(id => { makeCard('note', id, { x: 500, y: 300, text: 'kept despite failure' }); save(); render(); }, fileBoardId);
    await sleep(1600);
    const r = await page.evaluate(id => [FILES.status.get(id), $('#fileChip').textContent, $('#toast').textContent, Object.values(S.cards).some(c => c.text === 'kept despite failure')], fileBoardId);
    await page.evaluate(() => { FileSystemFileHandle.prototype.createWritable = window.__cw; });
    await page.evaluate(() => { save(); }); await sleep(1500);
    const f = JSON.parse(await readFile(page, 'File board.ideaspace.json'));
    return r[0] === 'error' && /Not saved/.test(r[1]) && /disk is full/.test(r[2]) && r[3] && f.cards.some(c => c.text === 'kept despite failure');
  });

  await check('File edited outside, no local changes: loaded from the file on reload', async () => {
    const f = JSON.parse(await readFile(page, 'File board.ideaspace.json'));
    f.cards.push({ id: 'outside1', type: 'note', board: f.root, x: 40, y: 600, w: 200, text: 'edited in another program' });
    await sleep(1100); await writeRaw(page, 'File board.ideaspace.json', JSON.stringify(f));
    await page.reload({ waitUntil: 'load' }); await sleep(2000);
    return page.evaluate(() => Object.values(S.cards).some(c => c.text === 'edited in another program'));
  });

  await check('File edited outside while you also changed it: asks which version (Keep both works)', async () => {
    const f = JSON.parse(await readFile(page, 'File board.ideaspace.json'));
    f.cards.push({ id: 'outside2', type: 'note', board: f.root, x: 40, y: 700, w: 200, text: 'second outside edit' });
    await sleep(1100); await writeRaw(page, 'File board.ideaspace.json', JSON.stringify(f));
    await page.evaluate(id => { makeCard('note', id, { x: 600, y: 600, text: 'my own change' }); save(); render(); }, fileBoardId);
    await sleep(1800);
    const asked = await page.evaluate(() => /changed outside/.test((document.querySelector('.modal') || {}).innerText || ''));
    await shot(page, 'conflict.png');
    await page.evaluate(() => [...document.querySelectorAll('.modal .btn')].find(b => b.textContent === 'Keep both').click()); await sleep(1800);
    const disk = JSON.parse(await readFile(page, 'File board.ideaspace.json'));
    const both = await page.evaluate(() => Object.values(S.cards).some(c => c.title && / \(from file\)$/.test(c.title)));
    return asked && both && disk.cards.some(c => c.text === 'my own change');
  });

  await check('Opening a file that is already open: goes to it, no duplicate', async () => {
    const n = await page.evaluate(() => Object.keys(S.cards).length);
    await page.evaluate(() => { window.__openName = 'File board.ideaspace.json'; openBoardFile(); }); await sleep(800);
    return page.evaluate(([n0, id]) => Object.keys(S.cards).length === n0 && cur === id, [n, fileBoardId]);
  });

  await check('Open file: a valid board file is added and linked', async () => {
    const f = { format: 'ideaspace-board', version: 1, title: 'From disk', root: 'r00t', cards: [{ id: 'c1', type: 'note', board: 'r00t', x: 10, y: 10, w: 200, text: 'hello' }, { id: 'c2', type: 'note', board: 'r00t', x: 300, y: 10, w: 200, text: 'world' }], conns: [{ id: 'k1', from: 'c1', to: 'c2' }] };
    await writeRaw(page, 'disk.ideaspace.json', JSON.stringify(f));
    await page.evaluate(() => { window.__openName = 'disk.ideaspace.json'; openBoardFile(); }); await sleep(700);
    const asked = await page.evaluate(() => /where should it go/i.test((document.querySelector('.modal') || {}).innerText || ''));
    await page.click('.modal .btn.pri'); await sleep(1800);
    return asked && await page.evaluate(() => boardTitle(cur) === 'From disk' && children(cur).length === 2 && Object.values(S.conns).some(k => k.from === 'c1' && k.to === 'c2') && FILES.status.get(cur) === 'saved');
  });

  const errFor = async (name, text) => {
    await writeRaw(page, name, text);
    const n = await page.evaluate(() => Object.keys(S.cards).length);
    await page.evaluate(nm => { window.__openName = nm; openBoardFile(); }, name); await sleep(800);
    const msg = await page.evaluate(() => (document.querySelector('.modal') || {}).innerText || '');
    await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach(m => m.remove()));
    const disk = await readFile(page, name);
    return { msg, same: (await page.evaluate(() => Object.keys(S.cards).length)) === n && disk === text };
  };
  await check('Corrupt file: clear error, nothing changed, file untouched', async () => { const r = await errFor('broken.ideaspace.json', '{"format":"ideaspace-board", "cards": [ oops'); return /damaged/.test(r.msg) && r.same; });
  await check('File from a newer format version: clear error, file untouched', async () => { const r = await errFor('future.ideaspace.json', JSON.stringify({ format: 'ideaspace-board', version: 99, title: 'x', root: 'r', cards: [] })); return /newer Ideaspace/.test(r.msg) && r.same; });
  await check('A full backup opened as a board: explains to use Import backup', async () => { const r = await errFor('backup.json', JSON.stringify({ cards: {}, conns: {}, spaces: [{ id: 'home', name: 'S' }] })); return /full Ideaspace backup/.test(r.msg) && r.same; });

  await check('Linked file damaged outside: Ideaspace stops writing to it and says so', async () => {
    await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach(m => m.remove()));
    await sleep(1100); await writeRaw(page, 'disk.ideaspace.json', 'not json at all');
    await page.reload({ waitUntil: 'load' }); await sleep(2000);
    await page.evaluate(() => { const id = Object.values(S.cards).find(c => c.title === 'From disk').id; openBoard(id); makeCard('note', id, { x: 1, y: 1, text: 'later edit' }); save(); });
    await sleep(1500);
    const st = await page.evaluate(() => { const id = fileRootOf(cur); return [FILES.status.get(id), $('#fileChip').textContent]; });
    return st[0] === 'error' && (await readFile(page, 'disk.ideaspace.json')) === 'not json at all';
  });

  await check('Move to browser only: unlinks, the file is kept', async () => {
    await page.evaluate(() => moveToBrowserOnly(fileRootOf(cur))); await sleep(300);
    return page.evaluate(() => !fileRootOf(cur) && $('#fileChip').textContent.includes('Saved here')) && (await readFile(page, 'disk.ideaspace.json')) === 'not json at all';
  });

  await check('Download a backup (board file) works and marks the board as backed up', async () => {
    const r = await page.evaluate(() => { let got = null; const o = window.downloadBlob; window.downloadBlob = (b, n) => { got = n; }; downloadBoardFile(); window.downloadBlob = o; return got; });
    return /\.ideaspace\.json$/.test(r || '') && await page.evaluate(() => !!exportLog()[topBoardOf(cur)]);
  });

  await check('Share link with unsafe content: javascript: link, CSS url() and odd fields are removed', () => page.evaluate(() => {
    const c = sanitizeCard({ id: 'a1', type: 'link', board: 'b', url: 'javascript:alert(1)', img: 'javascript:alert(2)', color: 'red;background:url(https://evil.example/x)', title: '<img src=x onerror=alert(1)>', items: 'x', extra: { deep: 1 } });
    const k = sanitizeConn({ from: 'a', to: 'b', color: 'url(x)', label: 'ok' });
    return !c.url && !c.img && !c.color && c.title.startsWith('<img') && !('extra' in c) && !k.color && k.label === 'ok' && sanitizeCard({ id: '../x', type: 'note' }) === null && sanitizeCard({ id: 'ok', type: 'script' }) === null;
  }));

  await check('Backup reminder: shows for an old browser-only board (3 weeks, #124), Not now snoozes it', async () => {
    await page.evaluate(() => {
      const b = makeCard('board', curSpace, { title: 'Old board' }); b.created = Date.now() - 22 * DAY;
      for (let i = 0; i < 4; i++) { const n = makeCard('note', b.id, { x: i * 220, y: 50, text: 'old ' + i }); n.created = Date.now() - 22 * DAY; }
      localStorage.removeItem('ideaspace.lastExport'); localStorage.removeItem('ideaspace.firstVisit'); save(); openBoard(b.id); // #124: not this browser's first weeks
    });
    await sleep(500);
    const shown = await page.evaluate(() => !!document.querySelector('#backupNag'));
    await shot(page, 'backup-reminder.png');
    await page.click('#backupNag .btn.tert'); await sleep(200);
    await page.evaluate(() => { openBoard(curSpace); }); await sleep(300); await page.evaluate(() => { openBoard(Object.values(S.cards).find(c => c.title === 'Old board').id); }); await sleep(400);
    const after = await page.evaluate(() => !!document.querySelector('#backupNag'));
    if (!shown || after) throw new Error('shown=' + shown + ' stillShownAfterDismiss=' + after + ' ' + JSON.stringify(await page.evaluate(() => ({ cur, froot: fileRootOf(cur), top: topBoardOf(cur), log: exportLog(), modal: !!document.querySelector('.modal') }))));
    return true;
  });

  await check('Dark mode: start screen and file menu readable', async () => {
    await page.evaluate(() => { toggleTheme(true); openStart(); }); await sleep(300);
    await shot(page, 'start-screen-dark.png');
    const ok = await page.evaluate(() => { const s = getComputedStyle(document.querySelector('#startScreen')); return s.backgroundColor.startsWith('rgba(24'); });
    await page.keyboard.press('Escape'); await page.click('#fileChip'); await sleep(200); await shot(page, 'file-menu-dark.png');
    await page.evaluate(() => { document.querySelectorAll('.pop').forEach(p => p.remove()); toggleTheme(false); });
    return ok;
  });
  await page.close();

  page = await newPage({ noFs: true, seenStart: true });
  await check('Browser without file saving: file option hidden, note and "Download a copy" offered', async () => {
    await page.evaluate(() => newBoardDialog()); await sleep(200);
    await shot(page, 'new-board-no-file-api.png');
    const r = await page.evaluate(() => [FS_OK, !!document.querySelector('.nbopt input[value=file]'), /can’t save straight to a file/.test(document.querySelector('.nbdlg').innerText), !!document.querySelector('.nbnote input[type=checkbox]')]);
    await page.keyboard.press('Escape');
    return r[0] === false && !r[1] && r[2] && r[3];
  });
  await check('Browser without file saving: Open file adds a copy from the file input', async () => {
    const tmp = path.join(require('os').tmpdir(), 'ideaspace-fallback.ideaspace.json');
    fs.writeFileSync(tmp, JSON.stringify({ format: 'ideaspace-board', version: 1, title: 'Fallback copy', root: 'rr', cards: [{ id: 'n1', type: 'note', board: 'rr', x: 0, y: 0, w: 200, text: 'copied' }], conns: [] }));
    const input = await page.$('#boardFileIn'); await input.uploadFile(tmp); await sleep(600);
    await page.click('.modal .btn.pri'); await sleep(700);
    fs.rmSync(tmp, { force: true });
    return page.evaluate(() => boardTitle(cur) === 'Fallback copy' && !fileRootOf(cur));
  });
  await page.close();

  page = await newPage({ phone: true });
  await check('Phone width: start screen and chip fit the screen', async () => {
    await page.evaluate(() => openStart()); await sleep(300);
    await shot(page, 'start-screen-phone.png');
    const r = await page.evaluate(() => { const s = document.querySelector('#startScreen'), b = document.querySelector('.stbox').getBoundingClientRect(); return b.right <= innerWidth + 1 && b.left >= -1 && s.scrollWidth <= s.clientWidth + 1 && [...s.querySelectorAll('.stnote, .stbtns .btn')].every(e => e.getBoundingClientRect().right <= innerWidth + 1); });
    await page.keyboard.press('Escape'); await sleep(200);
    await page.evaluate(() => newBoardDialog()); await sleep(200); await shot(page, 'new-board-phone.png');
    const d = await page.evaluate(() => { const m = document.querySelector('.modal').getBoundingClientRect(); return m.right <= innerWidth + 1; });
    return r && d;
  });
  await page.close();

  await browser.close();
  console.log('\nPhase 1 — where boards are saved');
  results.forEach(([ok, name, why]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (why ? '  →  ' + why : '')));
  const failed = results.filter(r => !r[0]).length;
  console.log(`\n${results.length - failed} passed, ${failed} failed.`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
