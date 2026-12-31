// The Windows app with the tools: maps, outlines, pages and decks kept in tools.json by the desktop server,
// slides on boards moved to decks at start, board cards used by slides. Runs desktop/Ideaspace.py's server
// (tools/test/desktop-server.py) with a temporary data folder. Usage: node test/desktop.js [unused] [shotDir]
const path = require('path'), fs = require('fs'), os = require('os'), { spawn } = require('child_process'), puppeteer = require('puppeteer-core');
const SHOTS = process.argv[3], PY = process.env.PYTHON || 'python';
const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
function server(dir) {
  return new Promise((res, rej) => {
    const p = spawn(PY, [path.join(__dirname, 'desktop-server.py'), dir], { stdio: ['ignore', 'pipe', 'pipe'] });
    let err = ''; p.stderr.on('data', d => err += d);
    p.stdout.on('data', d => { const m = String(d).match(/READY (\d+)/); if (m) res({ p, url: `http://127.0.0.1:${m[1]}/` }); });
    p.on('exit', c => rej(new Error('server exited ' + c + ' ' + err)));
  });
}
const readJson = f => JSON.parse(fs.readFileSync(f, 'utf8'));
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ideaspace-desk-'));
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const errors = [];
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const open = async url => {
    const p = await b.newPage(); p.on('pageerror', e => errors.push(e.message));
    await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
    await p.setViewport({ width: 1300, height: 900 }); await p.goto(url, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1800); return p;
  };
  let srv = await server(dir), p = await open(srv.url);
  const ev = (f, ...a) => p.evaluate(f, ...a);

  await check('The Windows app has the tools: Map, Outline, Page and Slides (tools.json), boards stay in boards.json', async () => {
    const r = await ev(() => ({ desk: store.desktop, tools: !!(store.tools && store.tools.desktop), v2: store.v2, v3: SLIDES_TOOL && document.body.classList.contains('v3') }));
    if (!(r.desk && r.tools && r.v2 === null && r.v3)) throw new Error(JSON.stringify(r)); return true; });
  await check('⋯ menu shows “Make a Map / Outline / Page from this board” (not the old board views)', async () =>
    (await ev(() => [...document.querySelectorAll('#moreMenu .fbtn')].filter(b => getComputedStyle(b).display !== 'none' && (b.dataset.view || b.classList.contains('mkfrom'))).map(b => b.id).join(' '))) === 'makeMapBtn makeOutlineBtn makePageBtn');
  await check('A new outline is written to tools.json (with a backup on the next save) and opens again after a restart', async () => {
    await ev(async () => { await setTool('outline'); await newToolDoc(); }); await sleep(600);
    await p.keyboard.type('Walrus plan'); await sleep(1500);
    await ev(async () => { if (OL.saveT) await olSave(); });
    const t = readJson(path.join(dir, 'tools.json'));
    if (!(t.outlines.length === 1 && JSON.stringify(t.outlines).includes('Walrus plan'))) throw new Error(JSON.stringify(t).slice(0, 300));
    await ev(() => setTool('board')); await sleep(300); await p.close();
    p = await open(srv.url);
    return ev(async () => (await store.tools.toolDocs('outlines')).some(o => JSON.stringify(o).includes('Walrus plan'))); });
  await check('Make a Map from this board works in the Windows app', async () => {
    await ev(() => { makeCard('note', cur, { x: 300, y: 300, text: 'Quokka idea' }); save(); }); await sleep(800);
    await ev(() => mapFromBoard()); await sleep(1200);
    const t = readJson(path.join(dir, 'tools.json'));
    return t.maps.length === 1 && JSON.stringify(t.maps).includes('Quokka idea') && t.links.some(l => l.mode === 'copy') && fs.existsSync(path.join(dir, 'tools.backup.json')); });
  await check('#140: Paste text to draft makes all four kinds, kept in the PC’s own files', async () => {
    const T = 'Heron trip\n\nPack\n- boots\n- [ ] book a tent\n'; const kinds = await ev(() => { openDraft('x'); const k = [...document.querySelectorAll('.drto input')].map(i => i.value).join(); document.querySelector('.modal .btn.tert').click(); return k; });
    for (const k of ['outline', 'page', 'map', 'board']) { await ev(async (T, k) => { await setTool('board'); await makeDraft(parseDraft(T), 'Heron ' + k, k); }, T, k); await sleep(700); }
    await sleep(900); await ev(() => saveNow()); await sleep(700); const t = readJson(path.join(dir, 'tools.json')), bd = readJson(path.join(dir, 'boards.json')), has = (l, k) => (l || []).some(d => d.title === 'Heron ' + k && JSON.stringify(d).includes('boots'));
    const ok = [has(t.outlines, 'outline'), has(t.pages, 'page'), has(t.maps, 'map'), JSON.stringify(bd).includes('Heron board')]; await ev(() => { location.hash = '#b=' + firstSpace(); }); await sleep(500);
    if (kinds !== 'outline,page,map,board' || ok.includes(false)) throw new Error(JSON.stringify({ kinds, ok })); return true; });
  await check('#176: typed without a pause, then the window is closed at once: it is all in the PC’s own files after the next start', async () => {
    const id = await ev(() => { const c = makeCard('note', cur, { x: 900, y: 900, text: '' }); saveNow(); renderBoard && routeKeep(); return c.id; }); await sleep(900);
    await ev(id => { select(id); document.querySelector(`.card[data-id="${id}"] textarea:not(.nhead):not(.nsub)`).focus(); }, id); const text = () => ((readJson(path.join(dir, 'boards.json')).cards[id] || {}).text || '');
    for (const end = Date.now() + 7000; Date.now() < end; await sleep(60)) await p.keyboard.type('w'); const mid = text().length; await p.keyboard.type(' egret end'); await p.close({ runBeforeUnload: true }); await sleep(300);
    p = await open(srv.url); const end = text(), left = await ev(() => Object.keys(localStorage).filter(k => k.startsWith('ideaspace.unsaved.')).length); if (!(mid > 20 && end.endsWith(' egret end') && !left)) throw new Error(JSON.stringify({ mid, end: end.slice(-20), left })); return true; });
  // #147: the app asks every 2 s whether the file was changed by something else. These hold the answers back to get the exact timing.
  await check('#147: a save while the app asks about the file: undo is kept, and it takes back the change', async () => {
    const r = await ev(async () => { const real = window.fetch, w = ms => new Promise(r => setTimeout(r, ms)); let id = null, answered, hold = new Promise(r => answered = r);
      const own = (o, u) => String(u).startsWith('/api/state') && o && o.method === 'PUT';
      window.fetch = async (u, o) => { if (own(o, u) && id) { const x = await real(u, o); await hold; await w(400); return x; }
        if (u === '/api/rev' && !id) { id = makeCard('note', cur, { x: 1500, y: 300, text: 'Heron race' }).id; saveNow(); await w(500); const x = await real(u, o); answered(); return x; } return real(u, o); };
      for (let i = 0; i < 60 && !id; i++) await w(100); await hold; await w(1500); window.fetch = real; await saveChain; const there = !!S.cards[id], can = ENGINE.canUndo; await undo(); await saveChain; return { there, can, after: !!S.cards[id] }; });
    if (!(r.there && r.can && !r.after)) throw new Error(JSON.stringify(r)); return true; });
  await check('#147: a change made while the boards are being read again is not lost', async () => {
    const r = await ev(async () => { const real = window.fetch, w = ms => new Promise(r => setTimeout(r, ms)); let id = null;
      window.fetch = async (u, o) => { if (u === '/api/rev') return new Response(id ? String(store.rev) : '99999'); if (u === '/api/state' && !(o && o.method) && !id) { const x = await real(u, o); id = makeCard('note', cur, { x: 1500, y: 600, text: 'Heron unsaved' }).id; save(); return x; } return real(u, o); };
      for (let i = 0; i < 60 && !id; i++) await w(100); await w(1500); window.fetch = real; await saveChain; return { id: !!id, there: !!S.cards[id] }; });
    const file = JSON.stringify(readJson(path.join(dir, 'boards.json'))).includes('Heron unsaved'); if (!(r.id && r.there && file)) throw new Error(JSON.stringify({ ...r, file })); return true; });
  await check('#147: a card saved into the file by something else still shows up by itself', async () => {
    await sleep(2500); const f = readJson(path.join(dir, 'boards.json')), sp = f.spaces[0].id; f.cards.outside1 = { id: 'outside1', type: 'note', board: sp, x: 1500, y: 900, w: 260, z: 1, created: 1, text: 'From outside' };
    const q = await fetch(srv.url + 'api/state', { method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-SaveMe': '1' }, body: JSON.stringify(f) }); if (!q.ok) throw new Error('PUT ' + q.status);
    await p.waitForFunction(() => S.cards.outside1, { timeout: 6000 }); return true; });
  // #151: the Save popup and the app write the same file. Nobody's work may be lost.
  const popup = async (fn, arg) => { const g = await fetch(srv.url + 'api/state', { headers: { 'X-SaveMe': '1' } }), f = await g.json(); fn(f, arg); const q = await fetch(srv.url + 'api/state', { method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-SaveMe': '1' }, body: JSON.stringify(f) }); if (!q.ok) throw new Error('PUT ' + q.status); };
  const file = () => readJson(path.join(dir, 'boards.json')), clip = (f, id) => { f.cards[id] = { id, type: 'note', board: f.spaces[0].id, x: 1900, y: 300, w: 260, z: 1, created: 1, text: 'Clip ' + id }; };
  await check('#151: a clip saved by the popup while you drag a card is kept, and so is your drop', async () => {
    const m = await ev(async () => { setToolNow('board'); await new Promise(r => setTimeout(r, 400)); const c = makeCard('note', cur, { x: 120, y: 700, text: 'Dragged one' }); await saveNow(); render(); $('#wrap').scrollTo(0, 500); await new Promise(r => setTimeout(r, 200)); const r = document.querySelector(`.card[data-id="${c.id}"]`).getBoundingClientRect(); return { id: c.id, x: r.left + 5, y: r.top + 5, x0: c.x }; });
    await p.mouse.move(m.x, m.y); await p.mouse.down(); await p.mouse.move(m.x + 80, m.y + 20, { steps: 4 }); await popup(clip, 'clipA'); await sleep(2400); await p.mouse.move(m.x + 200, m.y + 30, { steps: 4 }); await p.mouse.up(); await sleep(1200);
    const f = file(), r = await ev(id => ({ here: !!S.cards.clipA, x: S.cards[id].x, seen: !!document.querySelector('.card[data-id="clipA"]') }), m.id); if (!(f.cards.clipA && r.here && r.seen && f.cards[m.id].x > m.x0 + 100 && r.x === f.cards[m.id].x)) throw new Error(JSON.stringify({ r, inFile: !!f.cards.clipA, x: f.cards[m.id].x, x0: m.x0 })); return true; });
  await check('#151: a clip that arrives just before your own save: both are in the file; undo takes back only yours', async () => {
    await ev(() => { window.__f = window.fetch; window.fetch = (u, o) => (u === '/api/rev' ? new Promise(() => {}) : window.__f(u, o)); }); await sleep(300); await popup(clip, 'clipB');
    const id = await ev(async () => { const c = makeCard('note', cur, { x: 1500, y: 1200, text: 'Mine too' }); await saveNow(); await saveChain; return c.id; }); const f = file(); await ev(async () => { await undo(); await saveChain; }); const g = file(), r = await ev(() => { window.fetch = window.__f; return !!S.cards.clipB; });
    if (!(f.cards.clipB && f.cards[id] && g.cards.clipB && !g.cards[id] && r)) throw new Error(JSON.stringify({ clip: !!f.cards.clipB, mine: !!f.cards[id], after: !!g.cards.clipB, undone: !g.cards[id], r })); return true; });
  await check('#151: several saves waiting in a row keep it too; a card you deleted doesn’t come back', async () => {
    const id = await ev(async () => { const c = makeCard('note', cur, { x: 1500, y: 1500, text: 'To delete' }); await saveNow(); return c.id; }); await popup(clip, 'clipC');
    await ev(async id => { delete S.cards[id]; saveNow(); makeCard('note', cur, { x: 1500, y: 1700, text: 'Row 1' }); saveNow(); makeCard('note', cur, { x: 1500, y: 1900, text: 'Row 2' }); saveNow(); await saveChain; }, id); const f = file(), t = JSON.stringify(f);
    if (!(f.cards.clipC && !f.cards[id] && t.includes('Row 1') && t.includes('Row 2'))) throw new Error(JSON.stringify({ c: !!f.cards.clipC, gone: !f.cards[id] })); return true; });
  await check('#151: when putting both together fails halfway, the next save still keeps the clip', async () => {
    await popup(clip, 'clipD');
    const r = await ev(async () => { const real = window.fetch; let puts = 0; window.fetch = (u, o) => (u === '/api/rev' ? new Promise(() => {}) : o && o.method === 'PUT' && String(u) === '/api/state' && ++puts === 2 ? Promise.resolve(new Response('locked', { status: 500 })) : real(u, o));
      const id = makeCard('note', cur, { x: 1500, y: 2100, text: 'After the hiccup' }).id; await saveNow(); const failed = SAVE_STATE.failed; await saveNow(); window.fetch = real; return { id, puts, failed, ok: !SAVE_STATE.failed, here: !!S.cards.clipD }; }), f = file();
    if (!(r.failed && r.ok && r.here && f.cards.clipD && f.cards[r.id])) throw new Error(JSON.stringify({ ...r, clip: !!f.cards.clipD })); return true; });
  await check('#151: a change that could not be saved is not thrown away when the file changes; it is saved by itself later', async () => {
    const id = await ev(async () => { window.__f = window.fetch; window.fetch = (u, o) => (o && o.method === 'PUT' && String(u) === '/api/state' ? Promise.resolve(new Response('locked', { status: 500 })) : window.__f(u, o)); const c = makeCard('note', cur, { x: 1500, y: 2300, text: 'Not saved yet' }); await saveNow(); return c.id; });
    await popup(clip, 'clipE'); await sleep(3000); const during = await ev(id => ({ mine: !!S.cards[id], banner: !!document.getElementById('saveBanner') }), id); await ev(() => { window.fetch = window.__f; }); await sleep(3000);
    const f = file(), r = await ev(id => ({ mine: !!S.cards[id], clip: !!S.cards.clipE, banner: !!document.getElementById('saveBanner') }), id);
    if (!(during.mine && during.banner && r.mine && r.clip && !r.banner && f.cards[id] && f.cards.clipE)) throw new Error(JSON.stringify({ during, r, file: [!!f.cards[id], !!f.cards.clipE] })); return true; });
  await check('Search finds the outline and the map', async () => {
    await ev(() => setTool('board')); await sleep(300);
    await p.focus('#q'); await p.keyboard.type('walrus'); await sleep(700);
    const w = await ev(() => $('#results').textContent);
    await ev(() => { $('#q').value = ''; }); await p.keyboard.type('quokka'); await sleep(700);
    const q = await ev(() => $('#results').textContent);
    return /Outline/.test(w) && /Map/.test(q); });
  await p.close(); srv.p.kill(); await sleep(300);

  // a Windows app from before: slides on a board in boards.json, no tools.json
  const S = readJson(path.join(dir, 'boards.json')), board = Object.values(S.cards).find(c => c.type === 'board' && !c.trashed).id;
  S.cards.sl1 = { id: 'sl1', type: 'frame', board, x: 1000, y: 100, w: 960, h: 540, z: 1, created: 1, title: 'Opening', notes: 'Say hello', order: 1 };
  S.cards.sl2 = { id: 'sl2', type: 'frame', board, x: 2100, y: 100, w: 960, h: 540, z: 1, created: 1, title: 'Plan', order: 2 };
  S.cards.n1 = { id: 'n1', type: 'note', board, x: 1100, y: 200, w: 300, z: 5, created: 1, text: 'Hello audience' };
  const dir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'ideaspace-desk-'));
  fs.writeFileSync(path.join(dir2, 'boards.json'), JSON.stringify(S));
  srv = await server(dir2); p = await open(srv.url);
  await check('At start, slides on boards move to a deck; dated copies of boards.json are made first', async () => {
    const r = await ev(async () => { const d = await store.tools.toolDocs('decks'); return { n: d.length, slides: d[0] && d[0].slides.map(s => s.title + ':' + s.items.length).join(), notes: d[0] && d[0].slides[0].notes, kind: S.cards.sl1.kind, toast: $('#toast').innerText }; });
    const b2 = readJson(path.join(dir2, 'boards.json')), copies = fs.readdirSync(dir2).filter(f => /^boards\.pre-v3-.*\.json$/.test(f));
    const copy = copies[0] && readJson(path.join(dir2, copies[0]));
    if (!(r.n === 1 && r.slides === 'Opening:1,Plan:0' && r.notes === 'Say hello' && r.kind === 'group' && b2.cards.sl1.kind === 'group' && copies.length === 1 && copy.cards.sl1.kind === undefined && /moved to the new Slides tool/.test(r.toast)))
      throw new Error(JSON.stringify({ r, copies })); return true; });
  await check('After a restart the moved slide’s card is still “up to date”; editing the card makes it “source changed”', async () => {
    await p.close(); p = await open(srv.url);
    const st = async () => ev(async () => { const d = (await store.tools.toolDocs('decks'))[0]; await openDeckAt(d.id, 0); await new Promise(r => setTimeout(r, 600)); return statusOf(DK.deck.slides[0].items[0]); });
    const before = await st();
    await ev(() => setTool('board')); await sleep(300);
    await ev(() => { S.cards.n1.text = 'Hello everyone'; save(); }); await sleep(1200);
    const after = await st();
    if (!(before === 'up-to-date' && after === 'changed')) throw new Error(before + ' / ' + after); return true; });
  await check('Update takes the card’s new text into the slide and saves the deck to tools.json', async () => {
    await ev(async () => { await updateItems([DK.deck.slides[0].items[0]]); }); await sleep(1200);
    const t = readJson(path.join(dir2, 'tools.json'));
    return JSON.stringify(t.decks).includes('Hello everyone') && (await ev(() => statusOf(DK.deck.slides[0].items[0]))) === 'up-to-date'; });
  await check('The deck exports as a web page in the Windows app too', async () => {
    const html = await ev(async () => deckHtml(DK.deck, {}));
    return html.includes('Hello everyone') && html.includes('Opening'); });
  if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, 'desktop-deck.png') }); }
  await b.close(); srv.p.kill();
  for (const d of [dir, dir2]) fs.rmSync(d, { recursive: true, force: true });
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
