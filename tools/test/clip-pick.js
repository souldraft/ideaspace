// #153: extension 1.2.0: picking pictures on the page, Undo after saving, the board's icon on Save, and the Collaborate button.
// Runs beside clipper.js (each has its own browser). Usage: node test/clip-pick.js [appUrl] [shotDir]
const K = require('./clip-kit.js'), { sleep, until, look, pill, press, view, PARA } = K, fs = require('fs'), path = require('path');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3], results = [];
const check = async (name, fn) => { try { const r = await fn(); results.push([r !== false, name, JSON.stringify(r)]); } catch (e) { results.push([false, name, String(e.message).slice(0, 300)]); } };
const want = (v, why) => { if (!v) throw new Error(typeof why === 'string' ? why : JSON.stringify(why)); return true; };
(async () => {
  const s = await K.site(), x = await K.launch(APP), { b, w, ext } = x;
  const shot = async (p, n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n + '.png') }); } };
  const go = async u => { const p = await b.newPage(); await p.goto(s.at + u); await p.bringToFront(); return p; };
  const hit = async p => { await p.bringToFront(); await ext.triggerAction(p); };
  const shown = p => until(async () => { const v = await view(p); return v && (v.save || v.done) && !(await look(p, r => r.querySelector('.p').getAnimations().length)) && v; }), gone = p => until(async () => !(await view(p)));
  const boardsIn = p => until(async () => { const v = await view(p); return v.list.some(t => /Unsorted/.test(t)) && v; }, 20000);
  const saved = p => until(async () => { const v = await view(p); return (v && (v.done || v.say)) && v; }, 25000);
  const tray = () => w.evaluate(async () => (await chrome.storage.session.get('tray')).tray || []);
  const empty = () => w.evaluate(() => chrome.storage.session.set({ tray: [], full: false }));
  const app = async fn => { const p = await b.newPage(); await p.evaluateOnNewDocument(() => { for (const k of ['saveme.seenHowTo', 'ideaspace.seenStart', 'ideaspace.tourDone']) localStorage.setItem(k, '1'); }); await p.goto(APP); await p.waitForFunction(() => typeof started !== 'undefined' && started, { timeout: 30000 }); const r = await p.evaluate(fn); await p.close(); return r; };
  const select = (p, id) => p.evaluate(id => { const r = document.createRange(); r.selectNodeContents(document.getElementById(id)); getSelection().removeAllRanges(); getSelection().addRange(r); window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); }, id);
  // a right-click menu can't be opened by a test: call what it calls
  const menu = (p, info) => p.evaluate(() => location.href).then(u => w.evaluate(async (info, u) => { const t = (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0]; await start(t, p => { if (info.menuItemId === 'image') return Object.assign(clipFrom({ url: p.url, title: p.title, site: p.site }), { kind: 'image', img: info.srcUrl }); return clipFrom({ url: info.linkUrl, title: '' }); }); }, info, u));

  /* ---------- extension 1.2.0 (#153) ---------- */
  await w.evaluate(async app => { await chrome.storage.sync.set({ target: 'custom', custom: app }); }, APP); await empty();
  const pics = () => tray().then(t => t.filter(c => c.kind === 'image'));
  await check('Pick pictures: point shows a ring with +, a click picks it and does not reach the page, a second click takes it back', async () => {
    const q = await go('/gallery'); await hit(q); await shown(q); await press(q, '.picks'); await until(() => look(q, r => !!r.querySelector('.ok')));
    const [x1, y1] = await K.middle(q, '#g1'); await q.mouse.move(x1, y1); want(await until(() => look(q, r => !!r.querySelector('.ring:not(.on)'))), 'no ring'); await shot(q, 'picking');
    await q.mouse.click(x1, y1); want(await until(async () => (await pics()).length === 1), 'not picked'); want(q.url() === s.at + '/gallery', 'the link was followed'); want(await until(() => look(q, r => !!r.querySelector('.ring.on'))), 'no tick');
    await q.mouse.click(x1, y1); want(await until(async () => !(await pics()).length), 'not taken back');
    await q.mouse.click(x1, y1); await until(async () => (await pics()).length === 1); await q.mouse.click(...await K.middle(q, '#g2')); await until(async () => (await pics()).length === 2); await q.mouse.click(...await K.middle(q, '#bg')); want(await until(async () => (await pics()).length === 3), 'background picture');
    await sleep(500); await shot(q, 'picked'); const t = (await pics()).find(c => /g1/.test(c.img)); want(t && t.title === 'Blue door' && t.url === s.at + '/gallery', t);
    want(await look(q, r => !r.querySelector('.fly') && /3 pictures picked/.test(r.textContent)), 'fly left behind');
    await press(q, '.ok'); const v = await shown(q); await sleep(200); await shot(q, 'tiles'); const tiles = await look(q, r => r.querySelectorAll('.tl').length); want(tiles === 3 && v.cards.length === 1 && /^Save 4 to/.test(v.save), { tiles, v });
    await press(q, '.tl button'); want(await until(async () => (await view(q)).cards.length === 2), 'tile opens'); await press(q, '.hd .ib'); await gone(q); await q.mouse.click(x1, y1); await until(() => q.url().endsWith('/second'), 4000); const free = q.url().endsWith('/second'); await q.close(); return want(free, 'the page stayed blocked'); });
  await empty();
  await check('Pick pictures by keyboard: arrows move, Enter picks, Esc goes back to the panel (and does not close it)', async () => { const q = await go('/gallery'); await hit(q); await shown(q); await press(q, '.picks'); await sleep(100); await q.keyboard.press('ArrowRight'); await q.keyboard.press('ArrowRight'); await q.keyboard.press('Enter'); want(await until(async () => (await pics()).length === 1), 'not picked'); await q.keyboard.press('Escape'); const v = await shown(q); const ring = await look(q, r => !!r.querySelector('.ring')); await q.close(); return want(v.cards.length === 2 && !ring, { v, ring }); });
  await empty();
  await check('A page without pictures says so', async () => { const q = await go('/noimage'); await hit(q); await shown(q); await press(q, '.picks'); await sleep(100); const t = await look(q, r => r.querySelector('.hd').textContent); await q.close(); return want(/No pictures found/.test(t), t); });
  await empty();
  await check('Undo after saving: the card goes to the Trash, the clip is back with the board list open, and can be saved again', async () => {
    const q = await go('/undo-me'); await hit(q); await shown(q); await press(q, '.save'); let v = await saved(q); want(/Undo/.test(v.done), v); await sleep(500); await shot(q, 'undo'); want((await view(q)).cards.length === 0, 'cards did not leave');
    await press(q, '.undo'); v = await until(async () => { const z = await view(q); return z && z.cards.length === 1 && !z.done && z.list.length && z; }, 15000); want(v, 'nothing came back');
    const n = () => app(() => Object.values(S.cards).filter(c => c.title === 'Story undo-me').map(c => !!c.trashed)); const a = await n(); await q.bringToFront(); await q.keyboard.type('unsorted'); await q.keyboard.press('Enter'); await press(q, '.save'); await saved(q); const z = await n(); await q.close(); return want(a.length === 1 && a[0] && z.length === 2 && z.filter(t => !t).length === 1, { a, z }); });
  await empty();
  await check('The Save button wears the board’s own icon; no focus ring until a key is pressed', async () => { const q = await go('/'); await hit(q); await shown(q); await press(q, '.more'); await boardsIn(q); await q.keyboard.type('ideas'); await q.keyboard.press('Enter'); const i = await look(q, r => r.querySelector('.save .tile').textContent); await press(q, '.hd .ib'); await gone(q); await hit(q); await shown(q); const o = () => look(q, r => getComputedStyle(r.querySelector('.save')).outlineStyle); const a = await o(); await q.keyboard.press('Shift'); const z = await o(); await q.close(); return want(i === '💡' && a === 'none' && z !== 'none', { i, a, z }); });
  await empty();
  await check('Collaborate without a session: Ideaspace opens with its Collaborate window; the clip is kept', async () => { const q = await go('/'); await hit(q); await shown(q); await shot(q, 'collaborate'); const t = await look(q, r => r.querySelector('.co').textContent); await press(q, '.co'); const a = await until(async () => { for (const y of await b.pages()) if (y.url().startsWith(APP) && await y.evaluate(() => !!(typeof CO !== 'undefined' && CO.dlg && CO.dlg.body.isConnected))) return y; return null; }, 20000); const kept = (await tray()).length; if (a) await a.close(); await q.close(); return want(t === 'Collaborate' && a && kept === 1, { t, a: !!a, kept }); });

  await x.close(); s.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (ok ? '' : '  →  ' + w))); const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (ok ? '' : '  →  ' + w))); console.error(e); process.exit(2); });
