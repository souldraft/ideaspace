// #121 the domain move (VISION 0a): the banner at the old address downloads one .ideaspace.json with every board, its
// pictures and the other tools' documents; at the new address the empty start screen imports it, and everything is identical.
// Usage: node test/domain-backup.js [appUrl]
const puppeteer = require('puppeteer-core');
const fs = require('fs'), path = require('path'), os = require('os');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
// a real 2×2 PNG, so the picture bytes can be compared
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVQIW2P8z8DwnwEJMDIwMDAwAAA8+gQBiKD9zQAAAABJRU5ErkJggg==';
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'is121-'));
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const errors = [];
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const open = async (url, flags = true) => {
    const p = await b.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
    if (flags) await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); localStorage.setItem('ideaspace.tourDone', '1'); });
    await p.evaluateOnNewDocument(() => { window.canon = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a < b ? -1 : 1)) : x); });
    await p.setViewport({ width: 1300, height: 860 }); await p.goto(url, { waitUntil: 'load', timeout: 90000 });
    await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards && typeof started !== 'undefined' && started && !!document.querySelector('#canvas'), { timeout: 60000 }); await sleep(900);
    return p;
  };
  const wipe = async () => { // a fresh browser profile at the new address: no IndexedDB, no localStorage
    const p = await b.newPage(); await p.goto(new URL('../tools/', APP).href, { waitUntil: 'load' }).catch(() => {});
    await p.evaluate(async () => { localStorage.clear(); for (const d of (await indexedDB.databases())) await new Promise(r => { const q = indexedDB.deleteDatabase(d.name); q.onsuccess = q.onerror = q.onblocked = () => r(); }); });
    await p.close();
  };

  // ---- the old address (the ?moving flag stands in for souldraft.github.io) ----
  let p = await open(APP + '?moving');
  const made = await p.evaluate(async png => {
    const bd = makeCard('board', firstSpace(), { title: 'Move test', x: 100, y: 100 });
    const pic = makeCard('image', bd.id, { x: 120, y: 120, w: 200, src: png });
    const note = makeCard('note', bd.id, { x: 400, y: 120, text: 'Moving day' });
    await saveNow();
    const map = await store.tools.putToolDoc('maps', { id: 'm121', title: 'Move map', kind: 'mind', rootId: 'n1', nodes: { n1: { text: 'Centre' }, n2: { text: 'Branch', color: '#c9a678' } }, edges: [{ id: 'e1', from: 'n1', to: 'n2' }] });
    return { board: bd.id, pic: pic.id, note: note.id, cards: Object.keys(S.cards).length, map };
  }, PNG);
  const before = await p.evaluate(() => canon({ cards: S.cards, conns: S.conns, spaces: S.spaces }));
  const mapBefore = await p.evaluate(async () => { const m = await store.tools.toolDoc('maps', 'm121'); return JSON.stringify({ nodes: m.nodes, edges: m.edges, title: m.title, kind: m.kind, rootId: m.rootId }); });

  await check('At the old address the moving banner shows, with the exact words and a Download backup button', async () => {
    const st = await p.evaluate(() => { const m = document.getElementById('moveBanner'); return m && { text: m.querySelector('p').textContent, btn: [...m.querySelectorAll('button')].map(x => x.textContent.trim() || x.getAttribute('aria-label')) }; });
    if (!(st && st.text === 'We are moving to getideaspace.com. Download a backup of all your boards first.' && st.btn.includes('Download backup') && st.btn.includes('Hide this message'))) throw new Error(JSON.stringify(st)); return true; });

  await check('The banner is reachable by keyboard (Tab reaches Download backup)', async () => {
    await p.evaluate(() => document.activeElement && document.activeElement.blur());
    for (let i = 0; i < 80; i++) { await p.keyboard.press('Tab'); if (await p.evaluate(() => !!document.activeElement.closest('#moveBanner'))) return true; }
    throw new Error('never focused'); });

  let file = null;
  await check('Download backup saves one .ideaspace.json with the board, its picture and the map; no secrets', async () => {
    const cdp = await p.target().createCDPSession(); await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dir });
    await p.evaluate(() => [...document.querySelectorAll('#moveBanner button')].find(x => x.textContent.trim() === 'Download backup').click());
    for (let i = 0; i < 50 && !file; i++) { await sleep(200); const f = fs.readdirSync(dir).find(n => n.endsWith('.ideaspace.json')); if (f) file = path.join(dir, f); }
    if (!file) throw new Error('no file in ' + fs.readdirSync(dir).join(','));
    const text = fs.readFileSync(file, 'utf8'), d = JSON.parse(text);
    const ok = d.cards[made.pic] && d.cards[made.pic].src === PNG && d.tools && d.tools.maps.some(m => m.id === 'm121') && !/"(api[-_]?key|apikey|token|secret|password)"\s*:/i.test(text);
    if (!ok) throw new Error('content'); return true; });

  await check('After the download the banner goes away and stays away (dismissal remembered)', async () => {
    await sleep(300); if (await p.$('#moveBanner')) throw new Error('still there');
    await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => typeof started !== 'undefined' && started, { timeout: 60000 }); await sleep(900);
    return !(await p.$('#moveBanner')); });

  await check('Hide this message also dismisses it for good', async () => {
    await p.evaluate(() => { localStorage.removeItem('ideaspace.moveBannerDone'); moveBanner(); document.querySelector('#moveBanner button[aria-label="Hide this message"]').click(); });
    return await p.evaluate(() => !document.getElementById('moveBanner') && !!localStorage.getItem('ideaspace.moveBannerDone')); });
  await p.close();

  // ---- a normal address: no banner ----
  p = await open(APP);
  await check('At any other address (localhost, getideaspace.com) there is no banner', async () => {
    await p.evaluate(() => { localStorage.removeItem('ideaspace.moveBannerDone'); moveBanner(); });
    return !(await p.$('#moveBanner')); });
  await p.close();

  // ---- the new address: empty, import from the start screen ----
  await wipe();
  p = await open(APP + '?moved', false);   // the move is on hold (DOMAIN_MOVE false): ?moved stands in for getideaspace.com
  await check('The empty start screen says "Moving from the old address? Import your backup here." with an Import backup button', async () => {
    if (!(await p.$('#startScreen'))) await p.evaluate(() => openStart());
    const st = await p.evaluate(() => { const m = document.querySelector('#startScreen .stmove'); return m && { text: m.textContent, btn: m.querySelector('button').textContent.trim() }; });
    if (!(st && st.text.startsWith('Moving from the old address? Import your backup here.') && st.btn === 'Import backup')) throw new Error(JSON.stringify(st)); return true; });

  await check('Importing the file there brings back every board, the picture bytes and the map, identical', async () => {
    const [chooser] = await Promise.all([p.waitForFileChooser({ timeout: 5000 }), p.evaluate(() => document.querySelector('#startScreen .stmove button').click())]);
    await chooser.accept([file]);
    await p.waitForFunction(() => !!S.cards && Object.values(S.cards).some(c => c.title === 'Move test'), { timeout: 15000 });
    await p.waitForFunction(() => [...document.querySelectorAll('.toast, [role=status]')].some(t => /Backup imported/.test(t.textContent)), { timeout: 15000 }).catch(() => {}); await sleep(1200);
    const after = await p.evaluate(() => canon({ cards: S.cards, conns: S.conns, spaces: S.spaces }));
    const mapAfter = await p.evaluate(async () => { const m = await store.tools.toolDoc('maps', 'm121'); return m && JSON.stringify({ nodes: m.nodes, edges: m.edges, title: m.title, kind: m.kind, rootId: m.rootId }); });
    const pic = await p.evaluate(id => S.cards[id] && S.cards[id].src, made.pic);
    if (after !== before) { const A = JSON.parse(after), B = JSON.parse(before), d = []; for (const k of new Set([...Object.keys(A.cards), ...Object.keys(B.cards)])) if (JSON.stringify(A.cards[k]) !== JSON.stringify(B.cards[k])) d.push(k + ':' + JSON.stringify(B.cards[k]) + '=>' + JSON.stringify(A.cards[k])); throw new Error('boards differ ' + d.slice(0, 3).join(' ; ').slice(0, 900) + ' spaces ' + JSON.stringify([B.spaces, A.spaces])); } if (pic !== PNG) throw new Error('picture differs'); if (mapAfter !== mapBefore) throw new Error('map differs: ' + mapAfter);
    return !(await p.$('#startScreen')); });

  await check('After a reload everything is still there (saved, not only in memory)', async () => {
    await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => typeof started !== 'undefined' && started && S && S.cards, { timeout: 60000 }); await sleep(900);
    const after = await p.evaluate(() => canon({ cards: S.cards, conns: S.conns, spaces: S.spaces }));
    const m = await p.evaluate(async () => !!(await store.tools.toolDoc('maps', 'm121')));
    if (!m) throw new Error('map gone'); if (after !== before) { const A = JSON.parse(after), B = JSON.parse(before); const d = Object.keys({ ...A.cards, ...B.cards }).filter(k => JSON.stringify(A.cards[k]) !== JSON.stringify(B.cards[k])); throw new Error('cards differ: ' + d.map(k => JSON.stringify(B.cards[k]) + ' => ' + JSON.stringify(A.cards[k])).join(' ; ').slice(0, 700) + (JSON.stringify(A.spaces) !== JSON.stringify(B.spaces) ? ' spaces ' + JSON.stringify([B.spaces, A.spaces]) : '')); } return true; });

  await check('A board with many cards does not get the moving line on its start screen', async () => {
    await p.evaluate(() => { const bd = firstSpace(); for (let i = 0; i < 8; i++) makeCard('note', bd, { x: i * 30, y: 600, text: 'n' + i }); openStart(); });
    const has = !!(await p.$('#startScreen .stmove')); await p.evaluate(() => closeStart()); return !has; });

  await check('The service worker has a new cache name and retires itself when the old address redirects', async () => {
    const sw = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'sw.js'), 'utf8');
    return !sw.includes("'ideaspace-2.9.2-step2-96'") && /res\.redirected/.test(sw) && /registration\.unregister\(\)/.test(sw) && /keys\.filter\(k => k !== CACHE\)/.test(sw); });

  await b.close(); fs.rmSync(dir, { recursive: true, force: true });
  for (const [ok, name, err] of results) console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok || !err ? '' : '  — ' + err));
  const bad = results.filter(r => !r[0]).length; console.log(`\n${results.length - bad} passed, ${bad} failed.`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
