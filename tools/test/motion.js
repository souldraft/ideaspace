// #89 quality gate: motion. With the device set to reduced motion, walk every screen and open every menu, panel,
// dialog, toast, Present, Home, the side peek, focus mode and the board zoom-in, recording every animation and
// transition that starts: none may move anything (transform, translate, scale, rotate, left/top/right/bottom), and
// fades last 140 ms or less. Then with Settings → Motion → Full the same walk runs without errors and things move.
// Usage: node test/motion.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
const MOVES = ['transform', 'translate', 'scale', 'rotate', 'left', 'top', 'right', 'bottom', 'inset', 'offsetDistance'];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, protocolTimeout: 300000 });
  const check = async (name, fn) => { try { const r = await fn(); results.push([r !== false, name, '']); } catch (e) { results.push([false, name, e.message]); } };

  async function walk(mode) {
    const ctx = await b.createBrowserContext(), p = await ctx.newPage(), errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await p.evaluateOnNewDocument(m => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); if (m === 'full') localStorage.setItem('ideaspace.motion', 'full'); else localStorage.removeItem('ideaspace.motion'); }, mode);
    await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
    await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards && typeof started !== 'undefined' && started && !!document.querySelector('#canvas'), { timeout: 60000 }); await sleep(1200);
    // the recorder: every animation seen while an action plays (CSS animations, transitions, el.animate, view transitions)
    await p.evaluate(MOVES => {
      window.__rec = async ms => {
        const seen = new Set(), out = [], t0 = performance.now();
        const grab = () => { for (const a of document.getAnimations()) { if (seen.has(a)) continue; seen.add(a);
          let kf = []; try { kf = a.effect.getKeyframes(); } catch {}
          const props = new Set(); kf.forEach(k => Object.keys(k).forEach(x => { if (!['offset', 'easing', 'composite', 'computedOffset'].includes(x)) props.add(x); }));
          const moved = [...props].filter(x => MOVES.includes(x) && new Set(kf.map(k => String(k[x] == null ? '' : k[x]))).size > 1 && kf.some(k => k[x] != null && !/^(none|0px|auto|)$/.test(String(k[x]))));
          const tg = a.effect && a.effect.target, pe = a.effect && a.effect.pseudoElement;
          const t = a.effect.getTiming();
          out.push({ what: (a.animationName || a.transitionProperty || a.id || 'animate()') + (pe ? ' ' + pe : ''), on: tg ? (tg.id ? '#' + tg.id : tg.tagName.toLowerCase() + '.' + [...tg.classList].slice(0, 2).join('.')) : '?', dur: typeof t.duration === 'number' ? Math.round(t.duration) : 0, iters: t.iterations, props: [...props], moved });
        } };
        while (performance.now() - t0 < ms) { grab(); await new Promise(r => requestAnimationFrame(r)); }
        return out;
      };
    }, MOVES);
    const ids = await p.evaluate(async () => {
      const bd = makeCard('board', firstSpace(), { title: 'Motion walk', x: 60, y: 900 }); openBoard(bd.id);
      const n = makeCard('note', bd.id, { x: 120, y: 120, text: 'Walk' }), sub = makeCard('board', bd.id, { title: 'Inside', x: 480, y: 120 });
      makeCard('note', sub.id, { x: 0, y: 0, text: 'deep' }); makeCard('frame', bd.id, { x: 80, y: 80, w: 800, h: 450, title: 'Frame 1' });
      await saveNow(); render(); return { bd: bd.id, n: n.id, sub: sub.id };
    });
    await sleep(800);
    const esc = async () => { await p.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur()); await p.keyboard.press('Escape'); await sleep(250); };
    const steps = [
      ['··· menu', async () => { await p.click('#moreBtn'); }, esc],
      ['card right-click menu', async () => { const r = await p.evaluate(id => { const q = document.querySelector(`#canvas .card[data-id="${id}"]`).getBoundingClientRect(); return [q.left + 20, q.top + 10]; }, ids.n); await p.mouse.click(r[0], r[1], { button: 'right' }); }, esc],
      ['command palette', () => p.evaluate(() => openPalette()), esc],
      ['shortcut sheet', () => p.evaluate(() => openShortcuts()), esc],
      ['settings dialog', () => p.evaluate(() => openSettings()), esc],
      ['toast', () => p.evaluate(() => toast('Motion check')), async () => sleep(200)],
      ['Home', () => p.evaluate(() => openStart()), () => p.evaluate(() => closeStart())],
      ['side peek', () => p.evaluate(id => openPeek(id), ids.n), () => p.evaluate(() => closePeek())],
      ['focus mode', () => p.evaluate(() => setFocusMode(true)), () => p.evaluate(() => setFocusMode(false))],
      ['board zoom-in', () => p.evaluate(id => openBoard(id), ids.sub), async () => {}],
      ['board zoom-out', () => p.evaluate(id => openBoard(id), ids.bd), async () => {}],
      ['Fit glide', () => p.evaluate(() => zoomFit()), async () => {}],
      ['new card', () => p.evaluate(async id => { makeCard('note', id, { x: 300, y: 600, text: 'new' }); render(); }, ids.bd), async () => {}],
      ['Present', () => p.evaluate(() => present()), esc],
      ['theme switch', () => p.evaluate(() => themeSwitch(!document.body.classList.contains('dark'))), () => p.evaluate(() => themeSwitch(!document.body.classList.contains('dark')))],
      ['Map screen', () => p.evaluate(() => setTool('map')), async () => {}],
      ['Outline screen', () => p.evaluate(() => setTool('outline')), async () => {}],
      ['Page screen', () => p.evaluate(() => setTool('page')), async () => {}],
      ['Slides screen', () => p.evaluate(() => setTool('slides')), async () => {}],
      ['Board screen', () => p.evaluate(() => setTool('board')), async () => {}],
    ];
    const log = [];
    for (const [name, act, undo] of steps) {
      const rec = p.evaluate(() => __rec(900)); await sleep(30);
      try { await act(); } catch (e) { errors.push(name + ': ' + e.message); }
      const anims = await rec; log.push({ name, anims });
      try { await undo(); } catch (e) { errors.push(name + ' (closing): ' + e.message); }
      await sleep(400);
    }
    const motionAttr = await p.evaluate(() => document.body.dataset.motion);
    await ctx.close(); return { log, errors, motionAttr };
  }

  const reduced = await walk('device');
  await check('Reduced motion (device setting): the app is in reduced mode and the whole walk runs without errors', async () => {
    if (!(reduced.motionAttr === 'reduce' && !reduced.errors.length)) throw new Error(JSON.stringify({ attr: reduced.motionAttr, errors: reduced.errors })); return true; });
  await check('Reduced motion: no animation moves anything (menus, dialogs, palette, sheet, settings, toast, Home, peek, focus, zoom in/out, Fit, new card, Present, theme, five screens)', async () => {
    const bad = []; reduced.log.forEach(s => s.anims.filter(a => a.moved.length).forEach(a => bad.push(`${s.name}: ${a.what} on ${a.on} moves ${a.moved.join('/')}`)));
    if (bad.length) throw new Error(bad.slice(0, 12).join(' ; ')); return true; });
  await check('Reduced motion: every fade is 140 ms or less', async () => {
    const bad = []; reduced.log.forEach(s => s.anims.filter(a => a.iters !== Infinity && a.dur > 141).forEach(a => bad.push(`${s.name}: ${a.what} on ${a.on} ${a.dur}ms`)));
    if (bad.length) throw new Error(bad.slice(0, 12).join(' ; ')); return true; });

  const full = await walk('full');
  await check('Motion → Full (device still says reduce): the walk runs without errors and the app is in full mode', async () => {
    if (!(full.motionAttr === 'full' && !full.errors.length)) throw new Error(JSON.stringify({ attr: full.motionAttr, errors: full.errors })); return true; });
  await check('Motion → Full: things move again (menus, dialogs, peek and zoom-in play their motion)', async () => {
    const moving = full.log.filter(s => s.anims.some(a => a.moved.length)).map(s => s.name);
    const want = ['··· menu', 'settings dialog', 'side peek', 'board zoom-in'];
    if (!want.every(w => moving.includes(w))) throw new Error('moving: ' + moving.join(', ')); return true; });

  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
