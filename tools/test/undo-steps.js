// #91: one Undo takes back one step, even when saves queue up behind a slow one.
// Usage: node test/undo-steps.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards && typeof started !== 'undefined' && started && !!document.querySelector('#canvas'), { timeout: 60000 }); await sleep(800);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ev = (f, ...a) => p.evaluate(f, ...a);
  await ev(async () => { const bd = makeCard('board', firstSpace(), { title: 'Undo', x: 100, y: 100 }); openBoard(bd.id); await saveNow(); });
  await sleep(400);
  const engine = await ev(() => !!ENGINE);

  await check(`The history engine is on (${engine ? 'yes' : 'no: these checks use the older copy-based undo'})`, async () => true);

  await check('Unsaved changes, a click, one more card, a click — all at once: Undo takes back only the last card', async () => {
    const r = await ev(async () => {
      const wait = async want => { for (let i = 0; i < 60 && children(cur).length !== want; i++) await new Promise(r => setTimeout(r, 50)); return children(cur).length; };
      await saveChain; const n0 = children(cur).length;
      for (let i = 0; i < 3; i++) makeCard('note', cur, { x: 60 + i * 300, y: 60, text: 'Earlier ' + i }); save(); // a burst that hasn't been saved yet
      checkpoint(); const n1 = children(cur).length;                                                     // a click closes it
      makeCard('note', cur, { x: 60, y: 400, text: 'Last' }); save(); checkpoint(); const n2 = children(cur).length; // the next step, straight away
      undo(); const u1 = await wait(n1); undo(); const u2 = await wait(n0); redo(); const r1 = await wait(n1);
      return { n0, n1, n2, u1, u2, r1 }; });
    if (!(r.n1 === r.n0 + 3 && r.n2 === r.n1 + 1 && r.u1 === r.n1 && r.u2 === r.n0 && r.r1 === r.n1)) throw new Error(JSON.stringify(r)); return true; });

  await check('A save stuck behind a slow one (storage taking 1.5 s): the next change is still its own Undo step', async () => {
    const r = await ev(async () => {
      const wait = async want => { for (let i = 0; i < 80 && children(cur).length !== want; i++) await new Promise(r => setTimeout(r, 50)); return children(cur).length; };
      await saveChain; const real = store.save; let slow = true;
      store.save = function (...a) { const go = () => real.apply(store, a); if (!slow) return go(); slow = false; return new Promise(res => setTimeout(res, 1500)).then(go); };
      const n0 = children(cur).length;
      makeCard('note', cur, { x: 700, y: 400, text: 'A' }); save(); checkpoint();   // save A: slow
      makeCard('note', cur, { x: 700, y: 700, text: 'B' }); save(); checkpoint();   // save B: waits behind A
      await new Promise(r => setTimeout(r, 300));
      makeCard('note', cur, { x: 1000, y: 700, text: 'C' }); save(); checkpoint();  // save C: also waits
      await saveChain; store.save = real;
      const n3 = children(cur).length; undo(); const u1 = await wait(n3 - 1); undo(); const u2 = await wait(n3 - 2);
      const left = children(cur).map(c => c.text).filter(t => ['A', 'B', 'C'].includes(t)).sort().join('');
      return { n0, n3, u1, u2, left }; });
    if (!(r.n3 === r.n0 + 3 && r.u1 === r.n3 - 1 && r.u2 === r.n3 - 2 && r.left === 'A')) throw new Error(JSON.stringify(r)); return true; });

  await check('What is saved is the newest board once the queue empties (nothing lost by saving copies)', async () => {
    const r = await ev(async () => { makeCard('note', cur, { x: 1300, y: 100, text: 'Kept' }); save(); checkpoint(); await saveChain;
      const loaded = await store.load(); const all = loaded && (loaded.cards || (loaded.S && loaded.S.cards));
      return { have: !!all && Object.values(all).some(c => c.text === 'Kept'), n: all ? Object.keys(all).length : -1, live: Object.keys(S.cards).length }; });
    if (!(r.have && r.n === r.live)) throw new Error(JSON.stringify(r)); return true; });

  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
