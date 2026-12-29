// The storage upgrade (v1 -> v2) in a real browser with real IndexedDB.
// Usage: node test/migration.js [appUrl] [screenshotDir]   (serve the repo root on port 8765 first)
const path = require('path'), fs = require('fs'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3];
const ORIGIN = new URL(APP).origin;
const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
const canon = v => Array.isArray(v) ? '[' + v.map(canon).join(',') + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}' : JSON.stringify(v === undefined ? null : v);

(async () => {
  const F = await import(path.join(__dirname, '..', '..', 'tests', 'unit', 'fixtures.mjs').replace(/\\/g, '/').replace(/^([A-Z]):/, 'file:///$1:'));
  const fixture = F.small(); Object.assign(fixture.cards, F.withImages().cards);
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const check = async (name, fn) => { try { const r = await fn(); results.push([r !== false, name, '']); } catch (e) { results.push([false, name, e.message]); } };
  const shot = async (p, n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n) }); } };

  const fresh = async (hook) => {
    const ctx = await b.createBrowserContext(); const p = await ctx.newPage(); p.errors = [];
    p.on('pageerror', e => p.errors.push(e.message));
    await p.setViewport({ width: 1300, height: 820 });
    await p.evaluateOnNewDocument(h => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); if (h) window.__IDEASPACE_TEST__ = h; }, hook || null);
    return { ctx, p };
  };
  const plantV1 = (p, state) => p.goto(ORIGIN + '/app/manifest.webmanifest').then(() => p.evaluate(state => new Promise((res, rej) => {
    localStorage.setItem('ideaspace.theme', 'dark');
    const r = indexedDB.open('saveme', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => { const tx = r.result.transaction('kv', 'readwrite'); tx.objectStore('kv').put(state, 'state'); tx.oncomplete = () => { r.result.close(); res(); }; tx.onerror = () => rej(tx.error); };
    r.onerror = () => rej(r.error);
  }), state));
  const readV1 = p => p.evaluate(() => new Promise(res => { const r = indexedDB.open('saveme', 1); r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').get('state'); q.onsuccess = () => { res(q.result || null); r.result.close(); }; }; }));
  const v2Count = (p, s) => p.evaluate(s => new Promise(res => { const r = indexedDB.open('ideaspace'); r.onsuccess = () => { const q = r.result.transaction(s).objectStore(s).count(); q.onsuccess = () => { res(q.result); r.result.close(); }; }; r.onupgradeneeded = () => {}; }), s);
  const meta = p => p.evaluate(async () => store.v2 ? store.v2.meta() : null);
  const open = async p => { await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1800); };

  /* --- a person with boards in today's storage --- */
  const { ctx, p } = await fresh();
  await plantV1(p, fixture);
  await open(p);
  await check('Existing boards open after the upgrade, exactly as they were', async () => canon(await p.evaluate(() => S)) === canon(fixture));
  await check('The upgrade notice appears once, with “Download backup file”', async () => {
    const t = await p.evaluate(() => (document.querySelector('.modal') || {}).innerText || '');
    await shot(p, 'upgrade-notice.png');
    return /upgraded how it stores your boards/.test(t) && /Download backup file/.test(t);
  });
  await check('Boards are now in the v2 database (nodes, edges, boards, pictures as blobs)', async () => {
    const [n, e, bo, a] = [await v2Count(p, 'nodes'), await v2Count(p, 'edges'), await v2Count(p, 'boards'), await v2Count(p, 'assets')];
    const m = await meta(p);
    if (!(n === Object.keys(fixture.cards).length && e === 2 && bo >= 4 && a === 2 && m.schemaVersion === 2 && m.migrationState === 'done')) throw new Error(JSON.stringify({ n, e, bo, a, m })); return true;
  });
  await check('A backup was made and the old storage was not touched', async () => {
    const bk = await p.evaluate(async () => (await store.v2.backups()).length);
    return bk === 1 && canon(await readV1(p)) === canon(fixture);
  });
  await check('Settings were copied into the v2 settings store', async () => (await p.evaluate(() => new Promise(res => { const r = indexedDB.open('ideaspace'); r.onsuccess = () => { const q = r.result.transaction('settings').objectStore('settings').get('app'); q.onsuccess = () => res(q.result && q.result.value['ideaspace.theme']); }; }))) === 'dark');
  await check('Changes are saved to v2 and survive a reload; no notice the second time', async () => {
    await p.evaluate(() => { document.querySelectorAll('.modal-bg').forEach(m => m.remove()); S.cards.n1.text = 'edited after upgrade'; save(); });
    await sleep(900); await open(p);
    const t = await p.evaluate(() => S.cards.n1.text), modalShown = await p.evaluate(() => !!document.querySelector('.modal'));
    return t === 'edited after upgrade' && !modalShown && canon(await readV1(p)) === canon(fixture);
  });
  await check('Settings › Your data lists the backup, Go back and Remove old data', async () => {
    await p.evaluate(() => openSettings()); await sleep(700);
    const t = await p.evaluate(() => (document.querySelector('.stdata') || {}).innerText || '');
    await p.evaluate(() => document.querySelector('.stdata').scrollIntoView()); await shot(p, 'settings-your-data.png');
    await p.evaluate(() => document.querySelectorAll('.modal-bg').forEach(m => m.remove()));
    if (!(/Before the upgrade/.test(t) && /Go back to the previous version/.test(t) && /Remove old data/.test(t))) throw new Error(t); return true;
  });
  await check('Restore from the automatic backup brings back the state from before the upgrade', async () => {
    await p.evaluate(async () => { window.confirm = () => true; const bk = (await store.v2.backups()).find(b => /^pre-v2|^(saveme|v1)/.test(b.key) || b.source !== 'v2'); await restoreBackup(bk); });
    await sleep(900);
    // step 2.4: the restored slide moves to the Slides tool again; the board keeps it as a group
    const want = structuredClone(fixture); want.cards.f1.kind = 'group';
    const back = await p.evaluate(() => S), copies = await p.evaluate(async () => (await store.v2.backups()).map(x => x.source));
    if (!(canon(back) === canon(want) && copies.includes('before-restore'))) throw new Error(JSON.stringify({ f1: back.cards.f1, copies })); return true;
  });
  await check('Go back to the previous version: boards copied back, previous storage used after reload', async () => {
    await p.evaluate(() => { S.cards.n1.text = 'made in v2, kept when going back'; save(); });
    await sleep(600);
    await p.evaluate(() => { window.confirm = () => true; goBackToV1(); });
    await sleep(500); await p.waitForFunction(() => typeof store !== 'undefined' && !store.v2 && typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }); // the page reloads itself; on a busy computer that takes longer than a fixed wait
    const using = await p.evaluate(() => ({ v2: !!store.v2, flag: localStorage.getItem('ideaspace.storage'), text: S.cards.n1.text }));
    const v1 = await readV1(p);
    return !using.v2 && using.flag === 'v1' && using.text === 'made in v2, kept when going back' && v1.cards.n1.text === using.text;
  });
  await check('…and “Use the new storage again” upgrades again with a fresh backup', async () => {
    await p.evaluate(() => { window.confirm = () => true; localStorage.removeItem('ideaspace.storage'); });
    await open(p);
    const r = await p.evaluate(async () => ({ v2: !!store.v2, text: S.cards.n1.text, backups: (await store.v2.backups()).length, upgraded: !!store.upgraded }));
    return r.v2 && r.upgraded && r.text === 'made in v2, kept when going back' && r.backups >= 3;
  });
  await check('Remove old data deletes only the previous copy', async () => {
    await p.evaluate(async () => { document.querySelectorAll('.modal-bg').forEach(m => m.remove()); await store.removeV1(); await store.v2.markOldDataRemoved(); });
    await open(p);
    const m = await meta(p), v1 = await readV1(p), text = await p.evaluate(() => S.cards.n1.text);
    return v1 === null && m.oldDataRemoved === true && text === 'made in v2, kept when going back';
  });
  if (p.errors.length) results.push([false, 'No script errors (upgrade run)', p.errors.join(' | ')]);
  await ctx.close();

  /* --- an upgrade that crashes half-way --- */
  {
    const { ctx, p } = await fresh({ failAfter: 10 });
    await plantV1(p, fixture);
    await open(p);
    await check('Crash during the upgrade: boards still open from the old storage, with a calm message', async () => {
      const r = await p.evaluate(() => ({ same: !!S, v2: !!store.v2, msg: (document.querySelector('.modal') || {}).innerText || '' }));
      await shot(p, 'upgrade-failed.png');
      return canon(await p.evaluate(() => S)) === canon(fixture) && !r.v2 && /Your boards are safe/.test(r.msg) && /Nothing was changed/.test(r.msg);
    });
    await check('…nothing half-written in v2, and the old storage untouched', async () => (await v2Count(p, 'nodes')) === 0 && canon(await readV1(p)) === canon(fixture));
    const p2 = await ctx.newPage(); await p2.setViewport({ width: 1300, height: 820 });
    await open(p2);
    await check('…and the next start (no crash) upgrades successfully', async () => canon(await p2.evaluate(() => S)) === canon(fixture) && (await p2.evaluate(async () => store.v2 && store.v2.isV2())) === true);
    await ctx.close();
  }

  /* --- a brand-new person --- */
  {
    const { ctx, p } = await fresh();
    await open(p);
    await check('New person: starts straight on v2, sees the welcome board, no upgrade notice', async () => {
      const r = await p.evaluate(async () => ({ m: await store.v2.meta(), n: Object.keys(S.cards).length, modal: !!document.querySelector('.modal') }));
      return r.m.schemaVersion === 2 && r.m.migrationState === 'fresh' && r.n > 0 && !r.modal && (await v2Count(p, 'nodes')) === r.n;
    });
    await ctx.close();
  }

  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
