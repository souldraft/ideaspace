// #69: menus, popovers, dialogs and toasts grow from their trigger; toasts stack. Usage: node test/grow-menus.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.setRequestInterception(true); p.on('request', r => /^(http:\/\/localhost|data:|blob:)/.test(r.url()) ? r.continue() : r.abort());
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('saveme.previews', 'off'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 15000 }); await sleep(800);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const anim = sel => p.evaluate(sel => { const el = document.querySelector(sel); if (!el) return null; const a = el.getAnimations().find(a => !(a instanceof CSSTransition)); const r = el.getBoundingClientRect();
    return a ? { from: a.effect.getKeyframes()[0].transform, op: +a.effect.getKeyframes()[0].opacity, ms: a.effect.getTiming().duration, origin: getComputedStyle(el).transformOrigin, w: r.width, h: r.height } : { none: true, origin: getComputedStyle(el).transformOrigin, w: r.width }; }, sel);
  await check('The ··· menu scales from .96 with its transform-origin on the button’s side (--dur-3)', async () => {
    await p.click('#moreBtn'); await sleep(30); const a = await anim('#moreMenu');
    const side = await p.evaluate(() => { const m = $('#moreMenu').getBoundingClientRect(), bt = $('#moreBtn').getBoundingClientRect(); return { btnX: bt.left + bt.width / 2 - m.left, below: m.top >= bt.bottom - 1 }; });
    const ox = parseFloat(a.origin), oy = parseFloat(a.origin.split(' ')[1]);
    await p.keyboard.press('Escape'); await sleep(300);
    if (!(a.from === 'scale(0.96)' && a.ms === await p.evaluate(() => dur(3)) && Math.abs(ox - side.btnX) <= 24 && (side.below ? oy <= 1 : oy >= a.h - 1))) throw new Error(JSON.stringify({ a, side })); return true; });
  await check('Closing the ··· menu fades it out (--dur-2); a second click while it closes reopens it at once', async () => {
    await p.click('#moreBtn'); await sleep(300); await p.click('#moreBtn'); await sleep(20);
    const closing = await p.evaluate(() => { const m = $('#moreMenu'), a = m.getAnimations()[0]; return { hidden: m.hidden, out: !!a && +a.effect.getKeyframes()[1].opacity === 0 }; });
    await p.click('#moreBtn'); await sleep(30); const open = await p.evaluate(() => !$('#moreMenu').hidden && $('#moreBtn').getAttribute('aria-expanded') === 'true');
    await sleep(300); const still = await p.evaluate(() => !$('#moreMenu').hidden); await p.keyboard.press('Escape'); await sleep(300);
    if (!(closing.out && open && still)) throw new Error(JSON.stringify({ closing, open, still })); return true; });
  await check('Right-click Add menu grows from the pointer', async () => {
    await p.mouse.click(700, 500, { button: 'right' }); await sleep(30); const a = await anim('.pop');
    const at = await p.evaluate(() => { const r = document.querySelector('.pop').getBoundingClientRect(); return { x: 700 - r.left, y: 500 - r.top }; });
    await p.keyboard.press('Escape'); await p.mouse.click(1000, 300); await sleep(300);
    if (!(a && a.from === 'scale(0.96)' && Math.abs(parseFloat(a.origin) - at.x) <= 16)) throw new Error(JSON.stringify({ a, at })); return true; });
  await check('A dialog: the backdrop fades in (--dur-3) and the dialog rises 8px (--dur-4)', async () => {
    await p.evaluate(() => modal('Test dialog', h('p', {}, 'Hello'), [h('button', { class: 'btn', type: 'button' }, 'OK')])); await sleep(20);
    const r = await p.evaluate(() => { const bg = document.querySelector('.modal-bg'), m = bg.querySelector('.modal'), a = bg.getAnimations()[0], c = m.getAnimations()[0];
      return { bg: a && [+a.effect.getKeyframes()[0].opacity, a.effect.getTiming().duration], m: c && [c.effect.getKeyframes()[0].transform, c.effect.getTiming().duration], d3: dur(3), d4: dur(4) }; });
    await p.keyboard.press('Escape'); await sleep(200);
    if (!(r.bg && r.bg[0] === 0 && r.bg[1] === r.d3 && r.m && r.m[0] === 'translateY(8px)' && r.m[1] === r.d4)) throw new Error(JSON.stringify(r)); return true; });
  await check('Three toasts in a row stack 8px apart without overlapping, each readable', async () => {
    const r = await p.evaluate(async () => {
      toast('First message'); await new Promise(r => setTimeout(r, 80)); toast('Second message', 'Undo', () => { window.__undone = true; }); await new Promise(r => setTimeout(r, 80)); toast('Third message');
      await new Promise(r => setTimeout(r, 600));
      const els = [document.getElementById('toast'), ...document.querySelectorAll('.toastcopy')].filter(e => e.isConnected);
      const boxes = els.map(e => { const b = e.getBoundingClientRect(); return { t: e.textContent, top: b.top, bottom: b.bottom, left: b.left, right: b.right, op: +getComputedStyle(e).opacity }; }).sort((a, b) => a.top - b.top);
      const overlap = boxes.some((a, i) => boxes.slice(i + 1).some(c => a.top < c.bottom && c.top < a.bottom && a.left < c.right && c.left < a.right));
      const gaps = boxes.slice(1).map((x, i) => Math.round(x.top - boxes[i].bottom));
      const undo = [...document.querySelectorAll('.toastcopy button')].find(b => b.textContent === 'Undo'); undo && undo.click();
      return { n: boxes.length, texts: boxes.map(x => x.t), overlap, gaps, readable: boxes.every(x => x.op === 1 && x.top >= 0 && x.bottom <= innerHeight), undone: !!window.__undone };
    });
    if (!(r.n === 3 && !r.overlap && r.gaps.every(g => Math.abs(g - 8) <= 1) && r.readable && r.undone)) throw new Error(JSON.stringify(r)); return true; });
  await check('Reduced motion: menus and dialogs only fade, nothing scales or rises', async () => {
    await sleep(4500);
    const r = await p.evaluate(async () => { setMotionPref('reduce'); $('#moreBtn').click(); await new Promise(r => setTimeout(r, 20)); const a = $('#moreMenu').getAnimations()[0], mt = a && a.effect.getKeyframes()[0].transform;
      $('#moreBtn').click(); await new Promise(r => setTimeout(r, 300)); modal('T', h('p', {}, 'x')); await new Promise(r => setTimeout(r, 20));
      const c = document.querySelector('.modal').getAnimations()[0], dt = c && c.effect.getKeyframes()[0].transform; document.querySelector('.modal-bg').remove(); setMotionPref('device'); return { mt, dt }; });
    if (!(r.mt === 'none' && r.dt === 'none')) throw new Error(JSON.stringify(r)); return true; });
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  await b.close(); process.exit(results.every(r => r[0]) ? 0 : 1);
})();
