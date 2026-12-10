// Step 2.1: the database upgrade (IndexedDB version 1 -> 2 adds maps, outlines, pages, decks, links).
// An older tab holding version 1 open must not make the app fall back to the old storage; it waits and says why.
// Usage: node test/storage-upgrade.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', ROOT = new URL('../', APP).href;
const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const ctx = await b.createBrowserContext();
  const errors = []; const check = async (name, fn) => { try { const r = await fn(); results.push([r !== false, name]); } catch (e) { results.push([false, name + '  →  ' + e.message]); } };
  // the "old tab": version 1 of the database with the stores the previous code made, held open
  const old = await ctx.newPage(); await old.goto(ROOT, { waitUntil: 'load' });
  await old.evaluate(() => new Promise((res, rej) => {
    const r = indexedDB.open('ideaspace');
    r.onupgradeneeded = () => { for (const s of ['meta', 'workspace', 'spaces', 'boards', 'nodes', 'edges', 'assets', 'templates', 'settings', 'viewState', 'checkpoints', 'backups']) r.result.createObjectStore(s, { keyPath: s === 'meta' || s === 'settings' || s === 'checkpoints' || s === 'backups' ? 'key' : s === 'assets' ? 'hash' : s === 'viewState' ? 'boardId' : 'id' }); r.result.createObjectStore('ops', { keyPath: 'seq', autoIncrement: true }); };
    r.onsuccess = () => { window.__old = r.result; res(); }; r.onerror = () => rej(r.error);
  }));
  const app = await ctx.newPage(); app.on('pageerror', e => errors.push(e.message));
  await app.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
  app.goto(APP, { waitUntil: 'load' }).catch(() => {}); await sleep(2500);
  await check('While an older tab holds the database, the app waits and shows why (no fallback to old storage)', () => app.evaluate(() => {
    const n = document.getElementById('dbNotice'); return !!n && /Close other Ideaspace tabs/.test(n.textContent) && !(window.store && store.v2 === null && store.v2api); }));
  await old.evaluate(() => window.__old.close()); await sleep(2500);
  await check('Once the old tab lets go, the upgrade finishes: the new stores exist and v2 storage is in use', () => app.evaluate(() => new Promise(res => {
    const r = indexedDB.open('ideaspace'); r.onsuccess = () => { const d = r.result; const ok = d.version === 2 && ['maps', 'outlines', 'pages', 'decks', 'links'].every(s => d.objectStoreNames.contains(s)); d.close(); res(ok); };
  })));
  await check('The app works after the upgrade (a card saves)', () => app.evaluate(async () => { const c = makeCard('note', cur, { x: 100, y: 100, text: 'after upgrade' }); save(); await new Promise(r => setTimeout(r, 1500)); return !!S.cards[c.id]; }));
  await check('2.2: slides move to a deck in the real database; after a reload the board shows a group in its place', async () => {
    await app.evaluate(async () => { const f = makeCard('frame', cur, { x: 40, y: 40, w: 960, h: 540, title: 'Pitch', notes: 'Smile' }); f.order = 1; delete f.kind; // a slide, as an import would bring back
      makeCard('note', cur, { x: 120, y: 120, w: 240, text: 'Inside the slide' }); save(); await new Promise(r => setTimeout(r, 300)); await store.flush?.(); saveNow && saveNow(); await new Promise(r => setTimeout(r, 1500)); window.__f = f.id; });
    const fid = await app.evaluate(() => __f);
    const r = await app.evaluate(async () => { const st = await __v2api.open(); const out = await st.migrateToV3(); return out.report; });
    await app.reload({ waitUntil: 'load' }); await sleep(2000);
    const after = await app.evaluate(async fid => { const st = await __v2api.open(); const decks = await st.toolDocs('decks'); const d = decks.find(x => x.slides.some(s => s.id === fid));
      return { kind: S.cards[fid] && S.cards[fid].kind, title: S.cards[fid] && S.cards[fid].title, slides: framesOf(S.cards[fid].board).length, deck: d && d.slides[0].items.some(i => i.ref.snapshot.content.text === 'Inside the slide'), notes: d && d.slides[0].notes, v: (await st.meta()).schemaVersion }; }, fid);
    if (!(r.length === 1 && after.kind === 'group' && after.title === 'Pitch' && after.slides === 0 && after.deck === true && after.notes === 'Smile' && after.v === 3)) throw new Error(JSON.stringify({ r, after }));
    return true; });
  await check('A newer tab asking to upgrade makes this tab close its connection and ask for a reload', () => app.evaluate(() => new Promise(res => {
    const r = indexedDB.open('ideaspace', 3); r.onupgradeneeded = () => {}; r.onblocked = () => res('blocked');
    r.onsuccess = () => { r.result.close(); setTimeout(() => { const n = document.getElementById('dbNotice'); res(!!n && /Reload this tab/.test(n.textContent)); }, 100); };
  })).then(v => v === true || (() => { throw new Error(String(v)); })()));
  await check('No page errors', () => errors.length === 0 || (() => { throw new Error(errors.join(' | ')); })());
  await ctx.close(); await b.close();
  results.forEach(([ok, n]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
