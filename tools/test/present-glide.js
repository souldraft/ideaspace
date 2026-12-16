// #77: Present glides frame to frame with a progress bar; reduced motion fades; the Slides transition picker previews. Usage: node test/present-glide.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); localStorage.setItem('ideaspace.transition', 'move'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }); await sleep(1200);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ev = (f, ...a) => p.evaluate(f, ...a);
  await ev(() => {
    [['pf1', 100, 'One'], ['pf2', 1300, 'Two'], ['pf3', 2500, 'Three']].forEach(([id, x, t], n) => { S.cards[id] = { id, type: 'frame', board: cur, x, y: 200, w: 960, h: 540, z: 1, created: 1, title: t, order: n + 1 }; });
    S.cards.pn1 = { id: 'pn1', type: 'note', board: cur, x: 1400, y: 300, w: 300, z: 5, created: 1, text: 'Inside two' };
    render();
  }); await sleep(300);
  // where the canvas should be for frame n (the same sum present() does)
  const expect = () => ev(() => { const ov = $('#present'), st = ov.querySelector('.pstage'), n = +ov.querySelector('.pnum').textContent.split(' / ')[0] - 1, f = framesOf(cur)[n], vw = st.clientWidth, vh = st.clientHeight, k = Math.min(vw / f.w, vh / f.h) * .96;
    const m = new DOMMatrix(getComputedStyle(st.querySelector('.cv')).transform); return { dx: Math.abs(m.e - (vw / 2 - (f.x + f.w / 2) * k)), dy: Math.abs(m.f - (vh / 2 - (f.y + f.h / 2) * k)), dk: Math.abs(m.a - k) }; });
  const step = () => ev(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); const a = $('#present .cv').getAnimations().find(x => x.transitionProperty === 'transform'); return a ? a.effect.getTiming().duration : 0; });
  await check('Present with 3 frames: → twice, each step glides (--dur-5) and ends on the frame; the bar reads Frame n of 3', async () => {
    await ev(() => present()); await sleep(500);
    const d5 = await ev(() => dur(5)), out = [];
    for (let s = 0; s < 2; s++) { const d = await step(); await sleep(d5); await p.waitForFunction(() => !$('#present .cv').getAnimations().length, { timeout: 4000 }); const e = await expect(); out.push({ d, ...e, txt: await ev(() => $('#present .pprog').getAttribute('aria-valuetext')) }); }
    const ok = out.every(o => o.d === d5 && o.dx < 1 && o.dy < 1 && o.dk < .001) && out[1].txt === 'Frame 3 of 3';
    if (!ok) throw new Error(JSON.stringify({ d5, out })); return true; });
  await check('Esc stops presenting and returns to the board', async () => {
    await p.keyboard.press('Escape'); await sleep(200); return ev(() => !$('#present') && !!$('#canvas')); });
  await check('Reduced motion: the step is a fade (no transform glide), and it lands on the next frame', async () => {
    await ev(() => { setMotionPref('reduce'); present(); }); await sleep(400);
    const d = await step(); await sleep(800); const e = await expect(), n = await ev(() => $('#present .pnum').textContent);
    const title = await ev(() => $('#present .pfx').title);
    await p.keyboard.press('Escape'); await ev(() => setMotionPref('device')); await sleep(200);
    if (!(d === 0 && n === '2 / 3' && e.dx < 1 && /fade/.test(title))) throw new Error(JSON.stringify({ d, n, e, title })); return true; });
  await check('Present with no frames shows the empty screen (#65)', async () => {
    await ev(() => { ['pf1', 'pf2', 'pf3'].forEach(id => delete S.cards[id]); render(); present(); }); await sleep(300);
    const r = await ev(() => !!document.querySelector('.emptyscr') && !$('#present')); await p.keyboard.press('Escape'); await sleep(200); return r; });
  await check('Slides: the transition picker previews the option you point at, looping; reduced motion says it fades', async () => {
    await ev(async () => { await store.tools.putToolDoc('decks', { id: 'pg', title: 'Glide', spaceId: null, tags: [], size: '16:9', frozen: false, slides: [{ id: 's1', title: 'One', items: [] }, { id: 's2', title: 'Two', items: [] }] }); await openDeckAt('pg', 1); }); await sleep(800);
    await p.click('.dkstripbar .dkfxb'); await sleep(200);
    const prev = () => ev(() => { const a = document.querySelector('.dkpop .dkfxprev .b').getAnimations()[0]; return a ? { it: a.effect.getTiming().iterations === Infinity, t: a.effect.getKeyframes().map(k => k.transform || '').join('|') } : null; });
    await p.hover('.dkpop .dkopt[data-fx="slide"]'); await sleep(50); const s = await prev();
    await p.hover('.dkpop .dkopt[data-fx="zoom"]'); await sleep(50); const z = await prev();
    await p.keyboard.press('Escape'); await sleep(150);
    await ev(() => setMotionPref('reduce')); await p.click('.dkstripbar .dkfxb'); await sleep(200);
    await p.hover('.dkpop .dkopt[data-fx="slide"]'); await sleep(50); const c = await prev();
    const note = await ev(() => (document.querySelector('.dkpop .dkfxnote') || {}).textContent || '');
    await p.keyboard.press('Escape'); await ev(() => setMotionPref('device'));
    if (!(s && s.it === true && /translateX/.test(s.t) && z && /scale/.test(z.t) && c && !/translate|scale/.test(c.t) && /fade/.test(note))) throw new Error(JSON.stringify({ s, z, c, note })); return true; });
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  await b.close(); process.exit(results.every(r => r[0]) ? 0 : 1);
})();
