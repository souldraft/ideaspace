// #124 storage on this device: pictures shrink as they come in (one function for the board, pages and slides), a picture
// that isn't here says "Picture is on your other device" until it arrives, and a gentle backup reminder every 3 weeks.
// The test pictures are drawn in a canvas inside the page. Usage: node test/picture-storage.js [appUrl] [shotDir]
const puppeteer = require('puppeteer-core'), path = require('path'), fs = require('fs');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3], sleep = ms => new Promise(r => setTimeout(r, ms)), results = [];
const MISSING = 'Picture is on your other device', NOREF = 'asset:' + 'ab'.repeat(32);
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true }), errors = [];
  const open = async (ctx, { first = false, w = 1300, hh = 860 } = {}) => {
    const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
    await p.evaluateOnNewDocument(first => { if (!first) { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); } localStorage.setItem('ideaspace.checkUpdates', '0'); localStorage.setItem('saveme.previews', 'off'); }, first);
    await p.setViewport({ width: w, height: hh }); await load(p, () => p.goto(APP, { waitUntil: 'load' })); return p;
  };
  const load = async (p, go) => { await go(); await p.waitForFunction(() => typeof started !== 'undefined' && started && S && S.cards, { timeout: 60000 }); await sleep(900);
    await p.evaluate(() => { // the test pictures
      const canvasOf = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
      const file = (c, name, type, q) => new Promise(r => c.toBlob(x => r(new File([x], name, { type })), type, q));
      const noise = (g, w, h) => { const d = g.createImageData(w, h); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = v; d.data[i + 1] = (i / 4 % w) * 255 / w; d.data[i + 2] = 255 - v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); };
      window.TP = { canvasOf, file, noise, url: f => new Promise(r => { const x = new FileReader(); x.onload = () => r(x.result); x.readAsDataURL(f); }),
        photo: () => file(canvasOf(3000, 2000, noise), 'photo.jpg', 'image/jpeg', 0.95),
        small: () => file(canvasOf(300, 200, g => { g.fillStyle = '#c33'; g.fillRect(0, 0, 300, 200); }), 'small.png', 'image/png'),
        clear: () => file(canvasOf(2400, 1200, (g, w, h) => { noise(g, w, h); g.clearRect(0, 0, 1200, 1200); }), 'clear.png', 'image/png'),
        look: src => new Promise((r, j) => { const i = new Image(); i.onload = () => { const c = canvasOf(i.naturalWidth, i.naturalHeight, g => g.drawImage(i, 0, 0)), px = (x, y) => [...c.getContext('2d').getImageData(Math.floor(x * c.width), Math.floor(y * c.height), 1, 1).data];
          r({ w: c.width, h: c.height, type: src.slice(5, src.indexOf(';')), bytes: Math.round((src.length - src.indexOf(',')) * 0.75), left: px(0.1, 0.5), right: px(0.9, 0.5), top: px(0.5, 0.1), bottom: px(0.5, 0.9) }); }; i.onerror = () => j(new Error('unreadable')); i.src = src; }),
        same: async (src, f) => { const a = src.startsWith('data:') ? Uint8Array.from(atob(src.split(',')[1]), x => x.charCodeAt(0)) : new Uint8Array(await (await fetch(src)).arrayBuffer()), b = new Uint8Array(await f.arrayBuffer()); return a.length === b.length && a.every((v, i) => v === b[i]); },
        pics: () => Object.values(S.cards).filter(c => c.type === 'image' && c.board === cur && !c.trashed), put: f => { const dt = new DataTransfer(); [].concat(f).forEach(x => dt.items.add(x)); return dt; } }; }); };
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, r === false ? 'returned false' : errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } const [ok, , err] = results[results.length - 1]; console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok ? '' : '  →  ' + err)); };
  const shot = async (p, n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n) }); } };
  const need = (ok, what) => { if (!ok) throw new Error(typeof what === 'string' ? what : JSON.stringify(what)); return true; };
  const smallEnough = i => i.w <= 1600 && i.w >= 780 && Math.abs(i.w / i.h - 1.5) < 0.01 && i.bytes <= 1048576 * 1.02;

  /* ---------- 1. pictures shrink on the way in ---------- */
  let ctx = b.defaultBrowserContext(), p = await open(ctx); const ev = (f, ...a) => p.evaluate(f, ...a);
  await ev(async () => { const c = makeCard('board', firstSpace(), { title: 'Pictures', x: 60, y: 60 }); openBoard(c.id); await saveNow(); });
  const wait = n => p.waitForFunction(n => TP.pics().length === n, { timeout: 20000 }, n);
  await check('File picker (Add menu, Picture tool): a 3000×2000 photo is stored at most 1600 wide and about 1 MB', async () => {
    const big = await ev(async () => { const f = await TP.photo(), i = $('#fileIn'); i.files = TP.put(f).files; i.dispatchEvent(new Event('change')); return f.size; }); need(big > 2e6, 'the test photo is too small: ' + big); await wait(1);
    const i = await ev(() => TP.look(TP.pics()[0].src)); return need(smallEnough(i), i); });
  await check('Dropped on the board: shrunk too', async () => {
    await ev(async () => { const f = await TP.photo(), w = $('#wrap'), r = w.getBoundingClientRect(); w.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, clientX: r.left + 400, clientY: r.top + 300, dataTransfer: TP.put(f) })); }); await wait(2);
    const i = await ev(() => TP.look(TP.pics()[1].src)); return need(smallEnough(i), i); });
  await check('Pasted: shrunk too, and one undo takes it away', async () => {
    await sleep(600); await ev(async () => { const f = await TP.photo(); document.activeElement && document.activeElement.blur(); checkpoint(); document.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: TP.put(f) })); }); await wait(3);
    const i = await ev(() => TP.look(TP.pics()[2].src)); need(smallEnough(i), i); await sleep(600); await ev(() => undo()); await wait(2); return true; });
  await check('A picture 1600 wide is what a plain large picture becomes', async () => { const i = await ev(async () => TP.look(await shrinkPicture(await TP.file(TP.canvasOf(3200, 1600, (g, w, h) => { const l = g.createLinearGradient(0, 0, w, h); l.addColorStop(0, '#824'); l.addColorStop(1, '#48c'); g.fillStyle = l; g.fillRect(0, 0, w, h); }), 'g.jpg', 'image/jpeg', 1)))); return need(i.w === 1600 && i.h === 800, i); });
  await check('A small picture is kept exactly as it is: never enlarged, never re-saved', () => ev(async () => { const f = await TP.small(); return TP.same(await shrinkPicture(f), f); }));
  await check('See-through parts stay see-through', async () => { const i = await ev(async () => TP.look(await shrinkPicture(await TP.clear()))); return need(i.w <= 1600 && i.w > 700 && i.left[3] === 0 && i.right[3] === 255 && /webp|png/.test(i.type) && i.bytes <= 1048576 * 1.02, i); });
  await check('GIF and SVG files are left as they are, whatever their size', () => ev(async () => {
    const gif = new File([Uint8Array.from(atob('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'), c => c.charCodeAt(0)), new Uint8Array(1500000)], 'a.gif', { type: 'image/gif' });
    const svg = new File(['<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="3000"><rect width="4000" height="3000" fill="red"/></svg>'], 'a.svg', { type: 'image/svg+xml' });
    return await TP.same(await shrinkPicture(gif), gif) && await TP.same(await shrinkPicture(svg), svg); }));
  await check('An animated PNG or WebP is left as it is', () => ev(async () => { // a real PNG with an animation header; a WebP file whose header says it moves
    const crc = u => { let c = ~0; for (const x of u) { c ^= x; for (let k = 0; k < 8; k++) c = c & 1 ? c >>> 1 ^ 0xEDB88320 : c >>> 1; } return ~c >>> 0; };
    const body = new Uint8Array([97, 99, 84, 76, 0, 0, 0, 1, 0, 0, 0, 0]), chunk = new Uint8Array(20); chunk[3] = 8; chunk.set(body, 4); new DataView(chunk.buffer).setUint32(16, crc(body));
    const b = new Uint8Array(await (await TP.clear()).arrayBuffer()), apng = new File([b.slice(0, 33), chunk, b.slice(33)], 'a.png', { type: 'image/png' }); if (!(await picHead(apng)).moves || (await picHead(await TP.clear())).moves) return false;
    const w = new Uint8Array(40); w.set(new TextEncoder().encode('RIFF'), 0); w.set(new TextEncoder().encode('WEBPVP8X'), 8); w[20] = 2; if (!(await picHead(new File([w], 'a.webp', { type: 'image/webp' }))).moves) return false;
    return TP.same(await shrinkPicture(apng), apng); }));
  await check('A photo taken sideways (Exif orientation 6) is stored the right way up', async () => {
    const i = await ev(async () => { const c = TP.canvasOf(2400, 1200, g => { g.fillStyle = '#f00'; g.fillRect(0, 0, 1200, 1200); g.fillStyle = '#00f'; g.fillRect(1200, 0, 1200, 1200); });
      const b = new Uint8Array(await (await TP.file(c, 'x.jpg', 'image/jpeg', 0.95)).arrayBuffer());
      const exif = new Uint8Array([0xFF, 0xE1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4D, 0x4D, 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0]);
      return TP.look(await shrinkPicture(new File([b.slice(0, 2), exif, b.slice(2)], 'side.jpg', { type: 'image/jpeg' }))); });
    return need(i.h > i.w && i.top[0] > 200 && i.top[2] < 60 && i.bottom[2] > 200 && i.bottom[0] < 60, i); });
  await check('If the smaller copy fails, or would be bigger, the original is kept', () => ev(async () => {
    const f = await TP.photo(), was = HTMLCanvasElement.prototype.toBlob; let a, c;
    try { HTMLCanvasElement.prototype.toBlob = function (cb) { cb(null); }; a = await TP.same(await shrinkPicture(f), f);
      HTMLCanvasElement.prototype.toBlob = function (cb) { cb(new Blob([new Uint8Array(f.size + 10)], { type: 'image/jpeg' })); }; c = await TP.same(await shrinkPicture(f), f); } finally { HTMLCanvasElement.prototype.toBlob = was; }
    return a && c; }));
  await check('Something that is not a picture says so and adds nothing', async () => { const n = await ev(() => TP.pics().length); await ev(() => addImages([new File(['nonsense'], 'broken.png', { type: 'image/png' })])); return ev(n => TP.pics().length === n && /Could not read broken\.png/.test($('#toast').textContent), n); });
  await check('A video file: a short message with a link offer, and nothing is stored', async () => {
    const n = await ev(() => Object.keys(S.cards).length); await ev(() => addDroppedFiles([new File([new Uint8Array(5000)], 'clip.mp4', { type: 'video/mp4' })], { x: 300, y: 300 })); await sleep(200);
    need(await ev(n => Object.keys(S.cards).length === n && /Videos aren’t stored here\. Add a link instead/.test($('#toast').textContent), n), await ev(() => $('#toast').textContent)); await shot(p, 'video-message.png');
    await ev(() => $('#toast button').click()); await sleep(300); const ok = await ev(() => !!document.querySelector('.modal input')); await p.keyboard.press('Escape'); await ev(() => document.querySelectorAll('.modal-bg').forEach(m => m.remove())); return ok; });
  await check('Importing a backup leaves its pictures exactly as they are', () => ev(async () => {
    const f = await TP.photo(), src = await TP.url(f), data = JSON.parse(JSON.stringify(S)); data.cards.oldpic = { id: 'oldpic', type: 'image', board: cur, x: 40, y: 700, w: 280, src };
    await importData(new File([JSON.stringify(data)], 'backup.json')); return S.cards.oldpic.src === src; }));
  const pick = async click => { const [fc] = await Promise.all([p.waitForFileChooser({ timeout: 5000 }), click()]); return fc; };
  const tmp = path.join(require('os').tmpdir(), `ideaspace-photo-${process.pid}.jpg`);
  fs.writeFileSync(tmp, Buffer.from(await ev(async () => (await TP.url(await TP.photo())).split(',')[1]), 'base64'));
  await check('A page’s picture is shrunk by the same function', async () => {
    await ev(async ref => { await store.tools.putToolDoc('pages', { id: 'pgPic', title: 'Page', blocks: [{ id: 'bPic1', type: 'image' }, { id: 'bGone', type: 'image', src: ref, alt: 'A bridge' }] }); await openToolHit('page', 'pgPic'); }, NOREF);
    await p.waitForSelector('#toolView .pgimgpick button', { timeout: 8000 }); await (await pick(() => p.click('#toolView .pgimgpick button'))).accept([tmp]); await p.waitForFunction(() => PG.doc.blocks[0].src, { timeout: 15000 });
    const i = await ev(() => TP.look(PG.doc.blocks[0].src)); return need(smallEnough(i), i); });

  /* ---------- 2. a picture that isn't on this device ---------- */
  const miss = sel => ev(sel => { const e = document.querySelector(sel); return e && { role: e.getAttribute('role'), name: e.getAttribute('aria-label'), text: e.textContent, h: e.getBoundingClientRect().height }; }, sel);
  await check('A page shows the placeholder for a missing picture, named with its description', async () => { await ev(() => document.querySelector('#toolView .pgfig .picmiss').scrollIntoView({ block: 'center' })); await sleep(200); const m = await miss('#toolView .pgfig .picmiss'); await shot(p, 'missing-page.png'); return need(m && m.role === 'img' && m.name === MISSING + ': A bridge' && m.text === MISSING, m); });
  await check('A slide shows it too, and its picture tool shrinks as well', async () => {
    await ev(async ref => { await store.tools.putToolDoc('decks', { id: 'dkPic', title: 'Deck', size: '16:9', frozen: false, slides: [{ id: 'sl1', title: 'One', items: [{ id: 'it1', x: 80, y: 80, w: 400, h: 260, own: { type: 'image', src: ref } }] }] }); await openToolHit('slides', 'dkPic'); }, NOREF);
    await p.waitForSelector('#toolView .dkcanvas .picmiss', { timeout: 8000 }); const m = await miss('#toolView .dkcanvas .picmiss'); await shot(p, 'missing-slide.png'); need(m.name === MISSING && m.role === 'img', m);
    await (await pick(() => ev(() => pickPicture()))).accept([tmp]); await p.waitForFunction(() => DK.deck.slides[0].items.length === 2, { timeout: 15000 });
    const i = await ev(() => TP.look(DK.deck.slides[0].items[1].own.src)); return need(smallEnough(i), i); });
  fs.unlinkSync(tmp);
  await load(p, () => p.goto(APP, { waitUntil: 'load' })); const go = id => ev(id => openBoard(id), id);
  const board = await ev(async () => { const c = makeCard('board', firstSpace(), { title: 'Two devices', x: 60, y: 400 }); openBoard(c.id); await saveNow(); return c.id; });
  // the picture's reference is in the card, but the picture itself is not in this browser's storage
  const ref = await ev(async () => { const f = await TP.small(); makeCard('image', cur, { id: 'lost1', x: 80, y: 80, w: 280, src: await TP.url(f), text: 'Site photo' }); makeCard('note', cur, { id: 'side', x: 420, y: 80, w: 240, text: 'A note beside it' }); await saveNow();
    const n = (await store.v2.a.getAll('nodes')).find(n => n.id === 'lost1'); await store.v2.a.write([{ store: 'assets', del: n.content.image.slice(6) }]); return n.content.image; });
  await load(p, () => p.reload({ waitUntil: 'load' })); await go(board); await sleep(300);
  await check('A card whose picture isn’t here shows “Picture is on your other device”, with an accessible name', async () => {
    const m = await miss('.card[data-id="lost1"] .picmiss'); await shot(p, 'missing-card.png'); await ev(() => themeSwitch(!document.body.classList.contains('dark'))); await sleep(500); await shot(p, 'missing-card-2.png');
    return need(m && m.role === 'img' && m.name === MISSING + ': Site photo' && m.text === MISSING && m.h >= 100 && !(await ev(() => document.querySelector('.card[data-id="lost1"] .img img'))), m); });
  await check('Editing that card does not lose the picture’s reference', () => ev(async ref => { S.cards.lost1.text = 'Site photo, north'; save(); await saveNow(); return (await store.v2.a.getAll('nodes')).find(n => n.id === 'lost1').content.image === ref; }, ref));
  await check('Web page export has no broken picture for it', () => ev(async () => { const html = await toHtmlDoc(docBlocks(cur, false), 'x'); return !/src="(asset:|null|undefined|")/.test(html) && html.includes('Picture is on your other device'); }));
  await check('When the picture arrives, it takes the placeholder’s place, and stays after a reload', async () => {
    await ev(async () => { const f = await TP.small(); makeCard('image', cur, { id: 'again', x: 80, y: 420, w: 280, src: await TP.url(f) }); await saveNow(); }); await sleep(300);
    need(await ev(() => !document.querySelector('.card[data-id="lost1"] .picmiss') && /^data:image\/png/.test((document.querySelector('.card[data-id="lost1"] .img img') || {}).src || '')), 'not replaced');
    await load(p, () => p.reload({ waitUntil: 'load' })); await go(board); await sleep(200); return ev(() => /^data:image\/png/.test(S.cards.lost1.src) && !document.querySelector('.picmiss')); });
  await check('A picture added in another tab shows here, and is not lost when this tab saves', async () => {
    const q = await open(ctx); await q.evaluate(id => openBoard(id), board); await sleep(300);
    await q.evaluate(async () => { const f = await TP.file(TP.canvasOf(320, 200, g => { g.fillStyle = '#283'; g.fillRect(0, 0, 320, 200); }), 'green.png', 'image/png'); makeCard('image', cur, { id: 'fromTab', x: 420, y: 420, w: 280, src: await TP.url(f) }); await saveNow(); });
    await p.bringToFront(); await p.waitForFunction(() => S.cards.fromTab, { timeout: 8000 }); await sleep(300); const src = await ev(() => S.cards.fromTab.src || ''); need(/^data:image\/png/.test(src), 'src here: ' + src.slice(0, 40));
    await ev(async () => { S.cards.side.text = 'changed here'; save(); await saveNow(); }); await q.close(); return ev(async () => /^asset:/.test((await store.v2.a.getAll('nodes')).find(n => n.id === 'fromTab').content.image)); });
  await check('While pictures are still loading there is no message; then the picture appears', () => ev(async () => {
    const E = ENGINE, A = DK_ASSETS, all = store.tools.allAssets, hash = [...E.model.assets.keys()][0]; let go; const box = h('div'); document.body.append(box);
    try { ENGINE = null; DK_ASSETS = new Map(); store.tools.allAssets = () => new Promise(r => { go = async () => r(await all.call(store.tools)); });
      box.append(pictureEl('asset:' + hash, src => h('img', { src, alt: '' }), '')); const quiet = !box.querySelector('.picmiss, [role=img]') && !box.textContent && !box.querySelector('img');
      await go(); await new Promise(r => setTimeout(r, 200)); return quiet && !!box.querySelector('img') && !box.querySelector('.picmiss'); }
    finally { ENGINE = E; DK_ASSETS = A; delete store.tools.allAssets; box.remove(); } }));
  await p.close();

  /* ---------- 3. the backup reminder ---------- */
  ctx = await b.createBrowserContext(); p = await open(ctx); const nag = () => ev(() => { const n = $('#backupNag'); return n && n.innerText.replace(/\s+/g, ' ').trim(); });
  const again = async () => { await ev(() => { hideBackupNag(); return checkBackupNag(); }); return nag(); };
  await check('No reminder for the welcome cards alone, however old', async () => { await ev(async () => { Object.values(S.cards).forEach(c => { c.created = Date.now() - 90 * DAY; }); await saveNow(); }); return (await again()) === null; });
  await check('Maps, outlines, pages and decks count as your work', async () => ev(async () => { const n = 3, t = Date.now() - 22 * DAY, was = store.tools.toolDocs; try { store.tools.toolDocs = async st => st === 'maps' || st === 'outlines' || st === 'pages' ? [{ id: st, createdAt: t }] : []; const three = !!(await backupDue()); store.tools.toolDocs = async st => st === 'maps' ? [{ id: st, createdAt: t }] : []; return three && !(await backupDue()); } finally { delete store.tools.toolDocs; } }));
  await ev(async () => { const c = makeCard('board', firstSpace(), { id: 'mine', title: 'My work', x: 60, y: 60 }); c.created = Date.now() - 20 * DAY; for (let i = 0; i < 4; i++) makeCard('note', 'mine', { id: 'mine' + i, x: 60 + i * 280, y: 260, text: 'Mine ' + i }).created = Date.now() - 20 * DAY; openBoard('mine'); await saveNow(); });
  await check('Not before 3 weeks', async () => (await again()) === null);
  await ev(async () => { for (const c of Object.values(S.cards)) c.created = Date.now() - 22 * DAY; await saveNow(); });
  await check('After 3 weeks: “Download a backup?” with Download backup and Not now, and the focus stays where it was', async () => {
    await ev(() => $('#collabBtn').focus()); const t = await again(), kept = await ev(() => document.activeElement === $('#collabBtn')); await shot(p, 'reminder.png'); await ev(() => themeSwitch(!document.body.classList.contains('dark'))); await sleep(500); await shot(p, 'reminder-2.png');
    await p.setViewport({ width: 390, height: 800 }); await sleep(400); await shot(p, 'reminder-phone.png'); const fits = await ev(() => { const r = $('#backupNag').getBoundingClientRect(); const v = $('#viewSwitch').getBoundingClientRect(); return r.top >= v.bottom && r.left >= 0 && r.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth && [...$('#backupNag').querySelectorAll('button')].every(b => b.getBoundingClientRect().height >= 44); }); await p.setViewport({ width: 1300, height: 860 }); await sleep(300);
    need(fits, 'does not fit a phone'); return need(/^Download a backup\?.*Download backup Not now$/.test(t || '') && kept, t); });
  await check('Not while typing, presenting, in a dialog, or as a guest in a live board', async () => {
    const r = await ev(async () => { const out = {}, look = async () => { hideBackupNag(); await checkBackupNag(); return !!$('#backupNag'); };
      const t = h('textarea'); document.body.append(t); t.focus(); out.typing = await look(); t.remove();
      const pr = h('div', { id: 'dkpresent' }); document.body.append(pr); out.presenting = await look(); pr.remove();
      modal('A dialog', h('p', {}, 'x')); out.dialog = await look(); document.querySelectorAll('.modal-bg').forEach(x => x.remove());
      const was = CO.s; CO.s = { role: 'guest', state: 'x' }; try { out.guest = await look(); } finally { CO.s = was; } out.free = await look(); return out; });
    return need(!r.typing && !r.presenting && !r.dialog && !r.guest && r.free, r); });
  await check('“Not now” waits another 3 weeks', async () => { await p.click('#backupNag .btn.tert'); need((await again()) === null, 'still there'); const r = await ev(async () => [!!(await backupDue(Date.now() + 20 * DAY)), !!(await backupDue(Date.now() + 22 * DAY))]); return need(!r[0] && r[1], r); });
  await check('“Download backup” makes the everyday backup (exportData) and starts the 3 weeks again', async () => {
    await ev(() => localStorage.removeItem('ideaspace.nagSnooze')); need(await again(), 'no reminder');
    const r = await ev(async () => { let blob = null, calls = 0; const make = URL.createObjectURL, click = HTMLAnchorElement.prototype.click, was = window.exportData; URL.createObjectURL = b => { blob = b; return make.call(URL, b); }; HTMLAnchorElement.prototype.click = function () {}; window.exportData = () => { calls++; return was(); };
      try { $('#backupNag .btn').click(); await new Promise(r => setTimeout(r, 700)); } finally { URL.createObjectURL = make; HTMLAnchorElement.prototype.click = click; window.exportData = was; }
      const d = blob && JSON.parse(await blob.text()); return { calls, note: !!(d && d.cards.mine0) }; });
    return need(r.calls === 1 && r.note && (await nag()) === null && (await again()) === null, r); });
  await check('Settings can turn it off and on again', async () => {
    await ev(() => { localStorage.removeItem('ideaspace.lastExport'); }); need(await again(), 'no reminder');
    await ev(() => { openSettings(); $('#backupToggle').scrollIntoView({ block: 'center' }); }); await sleep(300); await shot(p, 'reminder-setting.png'); await ev(() => { $('#backupToggle').click(); document.querySelectorAll('.modal-bg').forEach(m => m.remove()); });
    need(!(await nag()) && (await again()) === null, 'still asks'); await ev(() => { setBackupReminder(true); }); await sleep(200); return !!(await again()); });
  await check('Not when the board already saves to a linked file, also after a reload', async () => {
    await ev(async () => { const hd = await (await navigator.storage.getDirectory()).getFileHandle('mine.ideaspace.json', { create: true }); await linkBoardToFile('mine', hd); }); await sleep(600);
    need((await ev(() => FILES.links.has('mine'))) && (await again()) === null, 'asks although linked'); await load(p, () => p.reload({ waitUntil: 'load' })); return !(await nag()); });
  await p.close();
  await check('Never on a first visit, even when old boards are opened then', async () => {
    const c2 = await b.createBrowserContext(); p = await open(c2, { first: true }); await sleep(500); need((await nag()) === null, 'asks at once');
    await ev(async () => { closeStart(); document.querySelectorAll('.coach').forEach(x => x.remove()); const c = makeCard('board', firstSpace(), { id: 'oldb', title: 'Old' }); c.created = 1e12; for (let i = 0; i < 4; i++) makeCard('note', 'oldb', { text: 'old ' + i, x: i * 260 }).created = 1e12; openBoard('oldb'); await saveNow(); });
    return (await again()) === null && ev(async () => !!(await backupDue(Date.now() + 22 * DAY))); });
  await b.close();
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
