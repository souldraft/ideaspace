// #68: cards enter and leave with motion; undo plays back. Usage: node test/card-motion.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.setRequestInterception(true); p.on('request', r => /^(http:\/\/localhost|data:|blob:)/.test(r.url()) ? r.continue() : r.abort());
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('saveme.previews', 'off'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 15000 }); await sleep(500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  // every card on the board with a running animation: [id, first keyframe transform, opacity]
  const animated = () => p.evaluate(() => [...document.querySelectorAll('#canvas .card')].filter(el => el.getAnimations().some(a => !(a instanceof CSSTransition))).map(el => { const a = el.getAnimations().find(a => !(a instanceof CSSTransition)), k = a.effect.getKeyframes()[0]; return [el.dataset.id || 'ghost', k.transform, +k.opacity, a.effect.getTiming().duration]; }));
  await p.evaluate(async () => { const bd = makeCard('board', cur, { title: 'Motion test' }); save(); openBoard(bd.id); await new Promise(r => setTimeout(r, 300)); for (let i = 0; i < 3; i++) makeCard('note', cur, { x: 100 + i * 320, y: 100, text: 'Old ' + i }); save(); render(); });
  await sleep(600);
  await check('Adding a note plays one entrance (scale .96 → 1, fade, --dur-3) on that card only', async () => {
    const id = await p.evaluate(() => { const c = makeCard('note', cur, { x: 100, y: 400, text: 'New one' }); save(); render(); return c.id; });
    await sleep(40); const a = await animated();
    if (!(a.length === 1 && a[0][0] === id && a[0][1] === 'scale(0.96)' && a[0][2] === 0 && a[0][3] === await p.evaluate(() => dur(3)))) throw new Error(JSON.stringify(a)); return true; });
  await check('Pasting 50 cards plays no entrance', async () => {
    await sleep(500);
    await p.evaluate(() => { const ids = []; for (let i = 0; i < 50; i++) ids.push(makeCard('note', cur, { x: 2000 + (i % 10) * 300, y: 2000 + Math.floor(i / 10) * 200, text: 'P' + i }).id); save(); render(); });
    await sleep(40); const a = await animated(); if (a.length) throw new Error(JSON.stringify(a.slice(0, 3))); return true; });
  await check('Delete: the card shrinks and fades as a ghost (--dur-2), then is gone; its line fades with it', async () => {
    await sleep(400);
    const r = await p.evaluate(async () => {
      const ks = children(cur).filter(c => c.type === 'note' && /^Old/.test(c.text)); const a = ks[0], bb = ks[1];
      const kid = uid(); S.conns[kid] = { id: kid, from: a.id, to: bb.id }; save(); render(); await new Promise(r => setTimeout(r, 300));
      select(a.id); trashCard(a.id);
      const g = document.querySelector('#canvas .card.ghost'), an = g && g.getAnimations()[0], line = [...document.querySelectorAll('.links g.conn')].find(x => !x.dataset.id);
      const out = { ghost: !!g, data: g && g.dataset.id, pe: g && getComputedStyle(g).pointerEvents, to: an && an.effect.getKeyframes()[1].transform, ms: an && an.effect.getTiming().duration, d2: dur(2), line: !!(line && line.getAnimations().length) };
      await new Promise(r => setTimeout(r, 400)); out.after = document.querySelectorAll('#canvas .card.ghost').length; return out;
    });
    if (!(r.ghost && !r.data && r.pe === 'none' && r.to === 'scale(0.96)' && r.ms === r.d2 && r.line && r.after === 0)) throw new Error(JSON.stringify(r)); return true; });
  await check('Delete then Ctrl+Z: the card is back with an entrance, and the board data matches the state before', async () => {
    await sleep(300);
    const before = await p.evaluate(() => { const c = children(cur).find(c => c.type === 'note' && c.text === 'Old 1'); window.__del = c.id; return JSON.stringify(children(cur).map(c => [c.id, c.x, c.y, c.text]).sort()); });
    await p.evaluate(() => { checkpoint(); select(window.__del); }); await p.keyboard.press('Delete'); await sleep(500);
    const gone = await p.evaluate(() => !document.querySelector(`.card[data-id="${window.__del}"]`));
    await p.keyboard.down('Control'); await p.keyboard.press('z'); await p.keyboard.up('Control'); await sleep(60);
    const a = await animated(), id = await p.evaluate(() => window.__del);
    await sleep(400); const after = await p.evaluate(() => JSON.stringify(children(cur).map(c => [c.id, c.x, c.y, c.text]).sort()));
    if (!(gone && a.some(x => x[0] === id && x[1] === 'scale(0.96)') && after === before)) throw new Error(JSON.stringify({ gone, a, same: after === before })); return true; });
  await check('Redo plays the exit again', async () => {
    await p.keyboard.down('Control'); await p.keyboard.press('y'); await p.keyboard.up('Control'); await sleep(40);
    const r = await p.evaluate(() => { const g = document.querySelector('#canvas .card.ghost'); return { ghost: !!g, gone: !document.querySelector(`.card[data-id="${window.__del}"]`) }; });
    if (!(r.ghost && r.gone)) throw new Error(JSON.stringify(r)); return true; });
  await check('Reduced motion: the entrance only fades (no scale) and the exit only fades', async () => {
    await sleep(400);
    const r = await p.evaluate(async () => { setMotionPref('reduce'); const c = makeCard('note', cur, { x: 700, y: 700, text: 'Calm' }); save(); render(); await new Promise(r => requestAnimationFrame(() => setTimeout(r, 20)));
      const el = document.querySelector(`.card[data-id="${c.id}"]`), a = el.getAnimations().find(a => !(a instanceof CSSTransition)), k = a && a.effect.getKeyframes()[0];
      trashCard(c.id); const g = document.querySelector('#canvas .card.ghost'), ga = g && g.getAnimations()[0], gk = ga && ga.effect.getKeyframes()[1];
      setMotionPref('device'); return { inT: k && k.transform, outT: gk && gk.transform }; });
    if (!(r.inT === 'none' && r.outT === 'none')) throw new Error(JSON.stringify(r)); return true; });
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  await b.close(); process.exit(results.every(r => r[0]) ? 0 : 1);
})();
