// #176: auto-save. Nothing depends on a pause in typing, on closing at the right moment, or on a save working the first time.
// Usage: node test/autosave.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', sleep = ms => new Promise(r => setTimeout(r, ms)), results = [], errors = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r === true && errors.length === n, name, JSON.stringify(r) + errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  let ctx, p; const ev = (f, ...a) => p.evaluate(f, ...a);
  const page = async () => { const q = await ctx.newPage(); q.on('pageerror', e => errors.push(e.message)); q.on('dialog', d => d.accept());
    await q.evaluateOnNewDocument(() => { for (const k of ['saveme.seenHowTo', 'ideaspace.seenStart', 'ideaspace.tourDone']) localStorage.setItem(k, '1'); localStorage.setItem('ideaspace.previews', 'off'); });
    await q.setViewport({ width: 1300, height: 860 }); await q.goto(APP); await q.waitForFunction(() => typeof started !== 'undefined' && started, { timeout: 60000 }); await sleep(500); return q; };
  const fresh = async () => { if (ctx) await ctx.close(); ctx = await b.createBrowserContext(); p = await page();
    await ev(async () => { const bd = makeCard('board', firstSpace(), { id: 'bAuto', title: 'Auto' }); makeCard('note', bd.id, { id: 'nAuto', x: 300, y: 150, text: '' }); saveNow(); await saveChain; openBoard(bd.id); }); await sleep(700); };
  const noteText = () => ev(async () => { const s = await store.v2.load(); return s.cards.nAuto ? s.cards.nAuto.text : null; }); // what is really in storage
  const focusNote = () => ev(() => { select('nAuto'); const t = document.querySelector('.card[data-id="nAuto"] textarea:not(.nhead):not(.nsub)'); t.focus(); t.setSelectionRange(t.value.length, t.value.length); });
  /** Types without any pause long enough for the usual save, and looks into storage after `ms`. */
  const typeOn = async (ms, look) => { let n = 0, got = null; const end = Date.now() + ms; while (Date.now() < end) { await p.keyboard.type(String(n++ % 10)); await sleep(60); } const t = Date.now(); got = look(); await p.keyboard.type('.'); await sleep(60); await p.keyboard.type('.'); got = await got; return { n, got, took: Date.now() - t }; };
  const reopen = async () => { const old = p; p = await page(); if (!old.isClosed()) await old.close().catch(() => {}); };
  const leftover = () => ev(() => Object.keys(localStorage).filter(k => k.startsWith('ideaspace.unsaved.')).length);

  await fresh();
  await check('Typing in a note without a pause: it is saved meanwhile, the cursor stays, Ctrl+Z still works', async () => {
    await focusNote(); const r = await typeOn(7500, noteText), here = await ev(() => { const t = document.activeElement; return t.closest('.card') && t.closest('.card').dataset.id === 'nAuto' && t.selectionStart === t.value.length && t.value; });
    await sleep(700); const before = await ev(() => S.cards.nAuto.text); await ev(() => undo()); await sleep(400); const after = await ev(() => S.cards.nAuto.text);
    return (r.got || '').length > 20 && !!here && here.length >= r.n && after.length < before.length || { ...r, here: !!here, before: before.length, after: after.length }; });
  const tools = { outline: ['outlines', 'OL.doc'], page: ['pages', 'PG.doc'], map: ['maps', 'MP.doc'] };
  for (const [t, [st]] of Object.entries(tools)) await check(`Typing in ${t === 'outline' ? 'an' : 'a'} ${t} without a pause: it is saved meanwhile`, async () => {
    await ev(async t => { await setTool(t); await newToolDoc(); }, t); await sleep(700); await ev(t => { if (t === 'map') MP.editing || mpEdit(MP.doc.rootId || Object.keys(MP.doc.nodes)[0]); else if (!document.activeElement.matches('textarea, input, [contenteditable]')) { const x = document.querySelector('.tvwrap textarea, .tvwrap [contenteditable]'); x && x.focus(); } }, t); await sleep(200);
    const id = await ev(t => ({ map: () => MP.doc, outline: () => OL.doc, page: () => PG.doc }[t]().id), t);
    const r = await typeOn(7500, () => ev(async (st, id) => JSON.stringify(await store.tools.toolDoc(st, id)), st, id)); await sleep(700); return /0123456789/.test(r.got) || r; });

  for (let i = 0; i < 3; i++) await check(`Closing the window right after typing (${i + 1}): the last words are there at the next start`, async () => {
    await fresh(); await focusNote(); await p.keyboard.type('last words ' + i); await p.close({ runBeforeUnload: true }); await sleep(300); p = await page(); const t = await noteText(), left = await leftover(); return t === 'last words ' + i && !left || { t, left }; });
  await check('Closing while the save itself is stuck: board, to-do and outline are put back at the next start, once', async () => {
    await fresh(); await ev(async () => { await setTool('outline'); await newToolDoc(); }); await sleep(600);
    const id = await ev(async () => { await olSave(); store.save = () => new Promise(() => {}); store.tools.putToolDoc = () => new Promise(() => {}); OL.doc.title = 'Stuck title'; olQueue(); S.cards.nAuto.text = 'stuck words'; makeCard('todo', 'bAuto', { id: 'tAuto', x: 700, y: 150, title: 'List', items: [{ t: 'one', d: false, id: 'i1' }] }); save(); return OL.doc.id; });
    await sleep(900); await p.close({ runBeforeUnload: true }); await sleep(300); p = await page(); await sleep(500);
    const look = () => ev(async id => { const s = await store.v2.load(); return [s.cards.nAuto.text, (s.cards.tAuto || { items: [{}] }).items[0].t, (await store.tools.toolDoc('outlines', id)).title, Object.keys(s.cards).length].join(); }, id);
    const one = await look(), left = await leftover(); await reopen(); const two = await look(); return one.startsWith('stuck words,one,Stuck title') && !left && one === two || { one, two, left }; });
  await check('Reloading the page right after typing keeps the words too', async () => {
    await fresh(); await focusNote(); await p.keyboard.type('before reload'); await p.reload(); await p.waitForFunction(() => typeof started !== 'undefined' && started); await sleep(500); const t = await noteText(); return t === 'before reload' || t; });
  await check('A card changed elsewhere since then: theirs stays and yours is added next to it; nothing is lost', async () => {
    await fresh(); await ev(() => { store.save = () => new Promise(() => {}); S.cards.nAuto.text = 'mine'; save(); }); await sleep(600);
    await p.close({ runBeforeUnload: true }); await sleep(200);
    // what another window saved in the meantime
    const q = await ctx.newPage(); await q.goto(new URL('manifest.webmanifest', APP).href).catch(() => {}); const note = await q.evaluate(() => { const k = Object.keys(localStorage).find(k => k.startsWith('ideaspace.unsaved.')), v = k && localStorage.getItem(k); if (k) localStorage.removeItem(k); return [k, v]; }); await q.close();
    p = await page(); await ev(async () => { S.cards.nAuto.text = 'theirs'; saveNow(); await saveChain; }); await ev(n => { if (n[0]) localStorage.setItem(n[0], n[1]); }, note); await reopen();
    const r = await ev(async () => { const s = await store.v2.load(); return Object.values(s.cards).filter(c => c.type === 'note' && ['mine', 'theirs'].includes(c.text)).map(c => c.text + '@' + c.board).sort().join(); }); return r === 'mine@bAuto,theirs@bAuto' || r; });
  await check('Hiding the window saves at once', async () => {
    await fresh(); await focusNote(); await p.keyboard.type('hidden'); await ev(() => { window.__t = saveTimer; Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }); const waiting = await ev(() => !!saveTimer); await ev(() => saveChain); const t = await noteText(); return !waiting && t === 'hidden' || { waiting, t }; });

  await check('An outline whose save failed is saved by itself later, without another change; reopened meanwhile, it is as you left it', async () => {
    await fresh(); await ev(async () => { await setTool('outline'); await newToolDoc(); await olSave(); }); await sleep(500);
    await ev(() => { window.__real = store.tools.putToolDoc.bind(store.tools); store.tools.putToolDoc = async () => { throw new Error('disk busy'); }; OL.doc.title = 'Try again'; olQueue(); }); await sleep(900);
    const id = await ev(() => OL.doc.id), told = await ev(() => document.getElementById('toast').textContent); await ev(() => olLeave()); await sleep(400); await ev(id => { toolDocOpen = id; return renderTool(); }, id); await sleep(300); const seen = await ev(() => OL.doc.title);
    await ev(() => { store.tools.putToolDoc = window.__real; }); await sleep(16000); const t = await ev(async id => (await store.tools.toolDoc('outlines', id)).title, id), dirty = await ev(() => autoDirty()); return /keeps trying/.test(told) && seen === 'Try again' && t === 'Try again' && !dirty || { told, seen, t, dirty }; });
  await check('A board save that failed is tried again by itself, and the “Not saved” banner goes', async () => {
    await fresh(); await ev(() => { window.__save = store.save; store.save = async () => { throw new Error('disk full'); }; S.cards.nAuto.text = 'second try'; save(); }); const quiet = console.error; await sleep(900);
    const banner = await ev(() => !!document.getElementById('saveBanner')); await ev(() => { store.save = window.__save; }); await sleep(16000); const t = await noteText(), after = await ev(() => !!document.getElementById('saveBanner')); return banner && t === 'second try' && !after || { banner, t, after }; });
  await check('Two windows: a change that could not be saved here survives what the other window saves, also when this one is then closed', async () => {
    await fresh(); const q = await page(); await ev(() => { store.save = async () => { throw new Error('disk full'); }; S.cards.nAuto.text = 'mine, not saved'; save(); }); await sleep(900);
    await q.evaluate(async () => { makeCard('note', 'bAuto', { id: 'nOther', x: 900, y: 150, text: 'from the other window' }); saveNow(); await saveChain; }); await sleep(2500);
    const seen = await ev(() => [S.cards.nAuto.text, !!S.cards.nOther].join()); await p.close({ runBeforeUnload: true }); await q.close(); await sleep(300); p = await page();
    const r = await ev(async () => { const s = await store.v2.load(); return [s.cards.nAuto.text, (s.cards.nOther || {}).text, Object.values(s.cards).filter(c => c.type === 'note').length].join('|'); }); return seen === 'mine, not saved,true' && r.startsWith('mine, not saved|from the other window|') || { seen, r }; });
  await check('Two windows: both could not save; when the first works again, the second keeps and saves its own change', async () => {
    await fresh(); const q = await page(); const bad = () => { window.__save = store.save; store.save = async () => { throw new Error('disk full'); }; };
    await ev(bad); await q.evaluate(bad); await ev(() => { S.cards.nAuto.text = 'window one'; save(); }); await q.evaluate(() => { makeCard('note', 'bAuto', { id: 'nTwo', x: 900, y: 150, text: 'window two' }); save(); }); await sleep(900);
    await ev(() => { store.save = window.__save; }); await sleep(16000); const kept = await q.evaluate(() => (S.cards.nTwo || {}).text); await q.evaluate(() => { store.save = window.__save; }); await sleep(16000);
    const r = await ev(async () => { const s = await store.v2.load(); return [s.cards.nAuto.text, (s.cards.nTwo || {}).text].join(); }); await q.close(); return kept === 'window two' && r === 'window one,window two' || { kept, r }; });
  await check('An outline that could not be saved here and was changed in another window: both versions are kept', async () => {
    await fresh(); await ev(async () => { await setTool('outline'); await newToolDoc(); await olSave(); }); await sleep(400); const id = await ev(() => OL.doc.id);
    await ev(() => { window.__real = store.tools.putToolDoc.bind(store.tools); store.tools.putToolDoc = async () => { throw new Error('busy'); }; OL.doc.title = 'Mine'; olQueue(); }); await sleep(900);
    const q = await page(); await q.evaluate(async id => { const d = await store.tools.toolDoc('outlines', id); await store.tools.putToolDoc('outlines', { ...d, title: 'Theirs' }); }, id); await q.close(); await ev(() => { store.tools.putToolDoc = window.__real; }); for (let i = 0; i < 80 && await ev(() => AUTO.failed.size); i++) await sleep(500);
    const r = await ev(async () => (await store.tools.toolDocs('outlines')).map(d => d.title).sort().join()); return r === 'Mine (recovered),Theirs' || r; });
  await check('Undo in an outline and close at once: the undone version is there, without a second copy', async () => {
    await fresh(); await ev(async () => { await setTool('outline'); await newToolDoc(); }); await sleep(600); await p.keyboard.type('keep'); await sleep(1500); const before = await ev(async () => { await olSave(); return JSON.stringify(OL.doc.items.map(i => i.text)); }); await p.keyboard.type(' this'); await sleep(1500);
    const want = await ev(() => { olHistory('undo'); store.tools.putToolDoc = () => new Promise(() => {}); return JSON.stringify(OL.doc.items.map(i => i.text)); }); await p.close({ runBeforeUnload: true }); await sleep(300); p = await page(); await sleep(500);
    const r = await ev(async () => (await store.tools.toolDocs('outlines')).map(d => d.title + JSON.stringify(d.items.map(i => i.text)))); return r.length === 1 && r[0] === want && want === before || { r, want, before }; });
  await check('Nothing changed for 12 seconds: nothing is saved', async () => {
    await fresh(); await sleep(1500); await ev(() => { window.__n = 0; const a = store.save.bind(store), c = store.tools.putToolDoc.bind(store.tools); store.save = (...x) => { window.__n++; return a(...x); }; store.tools.putToolDoc = (...x) => { window.__n++; return c(...x); }; }); await sleep(12000); const n = await ev(() => window.__n); return n === 0 || n; });
  await check('The copy made for each save is exact', () => ev(() => { const x = { a: [1, { b: null, c: undefined }], d: 'x', e: { f: [] } }, y = plainCopy(x); return JSON.stringify(x) === JSON.stringify(y) && 'c' in y.a[1] && y.a !== x.a && y.a[1] !== x.a[1]; }));

  await b.close(); let bad = 0; for (const [ok, n, x] of results) { if (!ok) bad++; console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (ok ? '' : '  ' + String(x).slice(0, 400))); }
  console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
