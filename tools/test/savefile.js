// Save to a file: this board / a space (and which boards) / everything; autosave status with Stop; the chip shows the
// file's name; Open file asks "into this space or as a new space"; browsers without file saving download instead.
// The file pickers are replaced by the browser's private file system (OPFS), as in save-location.js.
// Usage: node test/savefile.js [appUrl] [shotDir]
const path = require('path'), fs = require('fs'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3];
const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const errors = [];
  const newPage = async (opts = {}) => {
    const p = await browser.newPage();
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|favicon/.test(m.text())) errors.push(m.text()); });
    await p.evaluateOnNewDocument(o => {
      localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1');
      if (o.noFs) { window.showSaveFilePicker = undefined; window.showOpenFilePicker = undefined; return; }
      const dir = () => navigator.storage.getDirectory();
      window.showSaveFilePicker = async opt => { window.__suggested = opt.suggestedName; return (await dir()).getFileHandle(opt.suggestedName, { create: true }); };
      window.showOpenFilePicker = async () => [await (await dir()).getFileHandle(window.__openName)];
    }, opts);
    await p.setViewport(opts.phone ? { width: 390, height: 800, isMobile: true, hasTouch: true } : { width: 1300, height: 860 });
    await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1400);
    return p;
  };
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, r === false ? 'returned false' : errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, String(e && e.message || e).slice(0, 300)]); } };
  const shot = async (p, n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n) }); } };
  const readFile = (p, name) => p.evaluate(async n => { try { return await (await (await (await navigator.storage.getDirectory()).getFileHandle(n)).getFile()).text(); } catch { return null; } }, name);
  const writeRaw = (p, name, text) => p.evaluate(async (n, t) => { const h = await (await navigator.storage.getDirectory()).getFileHandle(n, { create: true }); const w = await h.createWritable(); await w.write(t); await w.close(); }, name, text);
  const modalText = p => p.evaluate(() => (document.querySelector('.modal') || {}).innerText || '');

  let page = await newPage();
  // a second space with two boards and a loose note, so "A space" has something to choose from
  await page.evaluate(() => {
    const sp = { id: 'sWork', name: 'Work' }; S.spaces.push(sp);
    makeCard('board', 'sWork', { id: 'bPlan', title: 'Plan', x: 40, y: 40 }); makeCard('board', 'sWork', { id: 'bDraft', title: 'Draft', x: 300, y: 40 });
    makeCard('note', 'bPlan', { id: 'nPlan', x: 10, y: 10, text: 'plan note' }); makeCard('note', 'bDraft', { id: 'nDraft', x: 10, y: 10, text: 'draft note' });
    makeCard('note', 'sWork', { id: 'nLoose', x: 40, y: 300, text: 'loose note' }); save(); openBoard('sWork');
  }); await sleep(500);

  await check('Save to a file on a space: "A space" is chosen, its boards are listed, the name is "<space>.ideaspace.json"', async () => {
    await page.click('#fileChip'); await sleep(200);
    await page.evaluate(() => [...document.querySelectorAll('.fmi')].find(b => /Save to a file/.test(b.textContent)).click()); await sleep(300);
    await shot(page, 'save-dialog-space.png');
    return page.evaluate(() => { const d = document.querySelector('.svdlg'); return d.querySelector('input[name=svwhat]:checked').value === 'space' && d.querySelector('input[value=board]').disabled
      && d.querySelector('[aria-label="File name"]').value === 'Work.ideaspace.json' && d.querySelector('select').value === 'sWork'
      && [...d.querySelectorAll('.svb')].map(l => l.textContent).join('|') === 'All boards|Draft|Plan|Cards on the space itself (1)' && !document.querySelector('.pop'); });
  });
  await check('Untick every board: Save is disabled; choosing another space refreshes the list and the name', async () => {
    await page.click('.svall input'); await sleep(50); await page.click('.svb input[data-loose]'); await sleep(50);
    const off = await page.evaluate(() => document.querySelector('.modal .btn.pri').disabled);
    await page.select('.svdlg select', 'home'); await sleep(100);
    const r = await page.evaluate(() => [document.querySelector('[aria-label="File name"]').value, document.querySelectorAll('.svb input[data-b]').length, document.querySelector('.modal .btn.pri').disabled]);
    await page.select('.svdlg select', 'sWork'); await sleep(100);
    return off && r[0] === 'Space 1.ideaspace.json' && r[1] === 2 && !r[2];
  });
  await check('Save a space: one file with its boards and loose cards, "Autosaving to …" with Stop, the chip shows the file name', async () => {
    await page.click('.modal .btn.pri'); await page.waitForFunction(() => FILES.status.get('set:sWork') === 'saved', { timeout: 15000 }).catch(() => {}); await sleep(200);
    const f = JSON.parse(await readFile(page, 'Work.ideaspace.json'));
    const texts = f.spaces[0].cards.map(c => c.text || c.title).sort().join('|');
    const r = await page.evaluate(() => [$('#toast').innerText, $('#fileChip').textContent, FILES.status.get('set:sWork'), fileLinkOf(cur)]);
    await shot(page, 'save-autosaving.png');
    return f.format === 'ideaspace-set' && f.version === 1 && f.scope === 'space' && f.spaces.length === 1 && f.spaces[0].root === 'sWork' && texts === 'Draft|Plan|draft note|loose note|plan note'
      && /Autosaving to Work\.ideaspace\.json/.test(r[0]) && /Stop/.test(r[0]) && r[1].includes('Work.ideaspace.json') && r[2] === 'saved' && r[3] === 'set:sWork';
  });
  await check('Changes anywhere in the space autosave, a board added later included; the chip shows the name inside its boards too', async () => {
    await page.evaluate(() => { makeCard('note', 'bDraft', { x: 50, y: 90, text: 'later in draft' }); makeCard('board', 'sWork', { id: 'bNew', title: 'Newer', x: 600, y: 40 }); save(); openBoard('bPlan'); });
    // wait for the autosave to land (under load it takes longer than a fixed pause)
    await page.waitForFunction(async () => { if (FILES.status.get('set:sWork') !== 'saved') return false; try { const t = await (await (await (await navigator.storage.getDirectory()).getFileHandle('Work.ideaspace.json')).getFile()).text(); return /later in draft/.test(t) && /Newer/.test(t); } catch { return false; } }, { timeout: 20000, polling: 250 }).catch(() => {});
    const f = JSON.parse(await readFile(page, 'Work.ideaspace.json'));
    const t = f.spaces[0].cards.map(c => c.text || c.title);
    return t.includes('later in draft') && t.includes('Newer') && (await page.evaluate(() => $('#fileChip').textContent.includes('Work.ideaspace.json') && FILES.status.get('set:sWork') === 'saved'));
  });
  await check('Reload: the space is still linked and saved', async () => {
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => typeof started !== 'undefined' && started && typeof FILES !== 'undefined' && FILES.links.has('set:sWork') && FILES.status.get('set:sWork') === 'saved', { timeout: 20000, polling: 250 }).catch(() => {});
    return page.evaluate(() => { openBoard('sWork'); return FILES.links.has('set:sWork') && FILES.status.get('set:sWork') === 'saved'; });
  });
  await check('File changed outside: asks; "Keep mine" writes your version back', async () => {
    const f = JSON.parse(await readFile(page, 'Work.ideaspace.json')); f.spaces[0].cards.push({ id: 'outX', type: 'note', board: 'sWork', x: 900, y: 900, w: 200, text: 'from elsewhere' });
    await sleep(1100); await writeRaw(page, 'Work.ideaspace.json', JSON.stringify(f));
    await page.evaluate(() => { makeCard('note', 'sWork', { x: 5, y: 600, text: 'mine' }); save(); }); await sleep(1500);
    const asked = /changed outside Ideaspace/.test(await modalText(page)); await shot(page, 'save-conflict.png');
    await page.evaluate(() => [...document.querySelectorAll('.modal .btn')].find(b => b.textContent === 'Keep mine').click()); await sleep(1200);
    const t = JSON.parse(await readFile(page, 'Work.ideaspace.json')).spaces[0].cards.map(c => c.text);
    return asked && t.includes('mine') && !t.includes('from elsewhere') && (await page.evaluate(() => FILES.status.get('set:sWork') === 'saved'));
  });
  await check('Some boards only: an unticked board is left out of the file and is not shown as autosaving', async () => {
    await page.evaluate(() => { moveToBrowserOnly('set:sWork'); openBoard('sWork'); }); await sleep(300); await page.evaluate(() => openSaveDialog()); await sleep(300);
    await page.click('.svb input[data-b=bDraft]'); await sleep(50);
    const allOff = await page.evaluate(() => !document.querySelector('.svall input').checked);
    await page.evaluate(() => { const i = document.querySelector('[aria-label="File name"]'); i.value = 'Plan only'; i.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.click('.modal .btn.pri'); await sleep(1200);
    const f = JSON.parse(await readFile(page, 'Plan only.ideaspace.json')); const t = f.spaces[0].cards.map(c => c.text || c.title);
    await page.evaluate(() => openBoard('bDraft')); await sleep(300); const c1 = await page.evaluate(() => $('#fileChip').textContent);
    await page.evaluate(() => openBoard('bPlan')); await sleep(300); const chips = [c1, await page.evaluate(() => $('#fileChip').textContent)];
    return allOff && t.includes('plan note') && !t.includes('draft note') && !t.includes('Draft') && chips[0].includes('Saved here') && chips[1].includes('Plan only.ideaspace.json');
  });
  await check('Stop (in the autosave message) stops saving; the file is kept', async () => {
    await page.evaluate(() => openBoard('sWork')); await sleep(300); await page.evaluate(() => openSaveDialog()); await sleep(300);
    await page.evaluate(() => { document.querySelector('input[value=all]').click(); }); await sleep(50);
    const name = await page.evaluate(() => document.querySelector('[aria-label="File name"]').value);
    await page.click('.modal .btn.pri'); await sleep(1200);
    const f = JSON.parse(await readFile(page, name));
    await page.evaluate(() => [...document.querySelectorAll('#toast button')].find(b => b.textContent === 'Stop').click()); await sleep(300);
    return name === 'Ideaspace - everything.ideaspace.json' && f.scope === 'all' && f.spaces.map(s => s.title).join() === 'Space 1,Work' && (await page.evaluate(() => !FILES.links.has('set:all'))) && (await readFile(page, name)) !== null;
  });
  await check('Open a space file "as a new space": a new space with its boards, linked to the file', async () => {
    const n = await page.evaluate(() => S.spaces.length);
    await page.evaluate(() => moveToBrowserOnly('set:sWork'));
    await page.evaluate(() => { window.__openName = 'Work.ideaspace.json'; openBoardFile(); }); await sleep(700);
    const t = await modalText(page); await shot(page, 'open-where.png');
    await page.evaluate(() => document.querySelector('input[name=opwhere][value=new]').click()); await page.click('.modal .btn.pri'); await sleep(1800);
    const r = await page.evaluate(n0 => { const sp = S.spaces[S.spaces.length - 1]; return [S.spaces.length === n0 + 1, sp.name, cur === sp.id, children(sp.id).filter(c => c.type === 'board').length, FILES.status.get('set:' + sp.id), $('#fileChip').textContent]; }, n);
    return /holds the space “Work”/.test(t) && /into this space/i.test(t) && /as a new space/i.test(t) && r[0] && r[1] === 'Work' && r[2] && r[3] === 3 && r[4] === 'saved' && r[5].includes('Work.ideaspace.json');
  });
  await check('Open a file "into this space": its cards are added beside what is there (no overlap), not linked', async () => {
    await page.evaluate(() => openBoard('home')); await sleep(300);
    const before = await page.evaluate(() => children('home').map(c => c.id));
    await page.evaluate(() => { window.__openName = 'Plan only.ideaspace.json'; openBoardFile(); }); await sleep(700);
    await page.click('.modal .btn.pri'); await sleep(900);
    return page.evaluate(b0 => {
      const old = children('home').filter(c => b0.includes(c.id)), added = children('home').filter(c => !b0.includes(c.id));
      const right = Math.max(...old.map(c => c.x + (c.w || 240)));
      return cur === 'home' && added.some(c => c.title === 'Plan') && added.every(c => c.x > right) && !FILES.links.has('set:home') && $('#fileChip').textContent.includes('Saved here');
    }, before);
  });
  await check('A damaged space file: clear error, nothing changed', async () => {
    await writeRaw(page, 'bad.ideaspace.json', JSON.stringify({ format: 'ideaspace-set', version: 1, spaces: [] }));
    const n = await page.evaluate(() => Object.keys(S.cards).length + S.spaces.length);
    await page.evaluate(() => { window.__openName = 'bad.ideaspace.json'; openBoardFile(); }); await sleep(600);
    const t = await modalText(page); await page.evaluate(() => document.querySelectorAll('.modal-bg').forEach(m => m.remove()));
    return /no boards in it/.test(t) && (await page.evaluate(() => Object.keys(S.cards).length + S.spaces.length)) === n;
  });
  await check('On a board: "This board" is chosen and the name is the board\u2019s; Esc closes the dialog', async () => {
    await page.evaluate(() => openBoard('bPlan')); await sleep(300); await page.evaluate(() => openSaveDialog()); await sleep(300);
    const r = await page.evaluate(() => [document.querySelector('input[name=svwhat]:checked').value, document.querySelector('[aria-label="File name"]').value, document.activeElement && document.activeElement.value]);
    await page.keyboard.press('Escape'); await sleep(100);
    return r[0] === 'board' && r[1] === 'Plan.ideaspace.json' && r[2] === 'board' && !(await page.$('.modal'));
  });
  await page.close();

  page = await newPage({ noFs: true });
  await check('Browser without file saving: the button says Download, with a note; a space downloads as one file', async () => {
    await page.evaluate(() => openSaveDialog()); await sleep(300);
    await shot(page, 'save-dialog-no-fs.png');
    const r = await page.evaluate(() => [document.querySelector('.modal .btn.pri').textContent, /can’t keep saving to a file/.test(document.querySelector('.svdlg').innerText)]);
    const got = await page.evaluate(() => { let g = null; window.downloadBlob = async (b, n) => { g = [n, await b.text()]; }; document.querySelector('.modal .btn.pri').click(); return new Promise(res => setTimeout(() => res(g), 200)); });
    const f = JSON.parse(got[1]);
    return r[0] === 'Download' && r[1] && got[0] === 'Space 1.ideaspace.json' && f.format === 'ideaspace-set' && f.spaces[0].root === 'home' && !(await page.$('.modal'));
  });
  await check('Browser without file saving: Open file asks where, then adds a copy as a new space', async () => {
    const tmp = path.join(require('os').tmpdir(), 'ideaspace-set-fallback.ideaspace.json');
    fs.writeFileSync(tmp, JSON.stringify({ format: 'ideaspace-set', version: 1, scope: 'space', title: 'Trip', spaces: [{ title: 'Trip', root: 'sTrip', cards: [{ id: 'tb', type: 'board', board: 'sTrip', x: 0, y: 0, title: 'Bookings' }, { id: 'tn', type: 'note', board: 'tb', x: 0, y: 0, w: 200, text: 'hotel' }], conns: [] }] }));
    const n = await page.evaluate(() => S.spaces.length);
    const input = await page.$('#boardFileIn'); await input.uploadFile(tmp); await sleep(600);
    await page.evaluate(() => document.querySelector('input[name=opwhere][value=new]').click()); await page.click('.modal .btn.pri'); await sleep(700);
    fs.rmSync(tmp, { force: true });
    return page.evaluate(n0 => S.spaces.length === n0 + 1 && boardTitle(cur) === 'Trip' && Object.values(S.cards).some(c => c.text === 'hotel') && !fileLinkOf(cur), n);
  });
  await page.close();

  page = await newPage({ phone: true });
  await check('Phone width: the dialog fits the screen and Save stays in view', async () => {
    await page.evaluate(() => openSaveDialog()); await sleep(300); await shot(page, 'save-dialog-phone.png');
    return page.evaluate(() => { const m = document.querySelector('.modal').getBoundingClientRect(); const a = document.querySelector('.modal .mact').getBoundingClientRect(); return m.left >= -1 && m.right <= innerWidth + 1 && document.querySelector('.modal').scrollWidth <= document.querySelector('.modal').clientWidth + 1 && a.bottom <= innerHeight && a.bottom <= m.bottom + 1; });
  });
  await page.close();

  await browser.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
