// #74: Map ideas glide to new places (layout change, add, fold); new ideas grow out of their parent. Usage: node test/map-glide.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }); await sleep(800);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ev = (f, ...a) => p.evaluate(f, ...a);
  await p.waitForSelector('#viewSwitch [data-tool-tab="map"]', { timeout: 20000 }); await p.click('#viewSwitch [data-tool-tab="map"]'); await p.waitForSelector('#toolView .tvnew, #toolView .tvemptynew', { timeout: 20000 }); await p.click('#toolView .tvnew, #toolView .tvemptynew'); await sleep(800);
  await p.keyboard.type('Trip'); await p.keyboard.press('Tab'); await p.keyboard.type('Pack'); await p.keyboard.press('Enter');
  await p.keyboard.press('Enter'); await p.keyboard.type('Book'); await p.keyboard.press('Tab'); await p.keyboard.type('Hotel'); await p.keyboard.press('Enter'); await p.keyboard.press('Escape'); await sleep(700);
  const rects = () => ev(() => Object.fromEntries([...MP.root.querySelectorAll('.mpstage > .mpnode')].map(el => { const r = el.getBoundingClientRect(); return [el.dataset.id, [Math.round(r.left), Math.round(r.top)]]; })));
  const dirBtn = t => ev(t => { const b = [...MP.root.querySelectorAll('.mpbar .vbtn')].find(x => x.textContent.includes(t)); b.click(); }, t);
  await check('Right → Radial: each moving idea runs one transform animation (--dur-4) and ends where the instant switch puts it (within 1px)', async () => {
    await dirBtn('Right'); await sleep(700);
    await dirBtn('Radial'); await sleep(30);
    const a = await ev(() => [...MP.root.querySelectorAll('.mpstage > .mpnode')].map(el => { const an = el.getAnimations(); return [an.length, an[0] ? an[0].effect.getTiming().duration : 0, an[0] ? String(an[0].effect.getKeyframes()[0].transform) : '']; }));
    const lines0 = await ev(() => MP.root.querySelector('.mpstage > svg.mplines')); await sleep(120);
    const linesMoved = await ev(() => !!MP.root.querySelector('.mpstage > svg.mplines'));
    await sleep(500); const glided = await rects();
    await ev(() => { setMotionPref('reduce'); drawMap(); }); await sleep(100); const instant = await rects(); await ev(() => setMotionPref('device'));
    const d4 = await ev(() => dur(4)), moving = a.filter(x => x[0]);
    const off = Object.keys(instant).filter(k => !glided[k] || Math.abs(glided[k][0] - instant[k][0]) > 1 || Math.abs(glided[k][1] - instant[k][1]) > 1);
    if (!(moving.length >= 3 && moving.every(x => x[0] === 1 && x[1] === d4 && /translate/.test(x[2])) && linesMoved && !off.length)) throw new Error(JSON.stringify({ a, off, d4 })); return true; });
  await check('Lines follow during the glide: the drawn lines change between frames, and end matching the ideas', async () => {
    const lines = () => [...MP.root.querySelectorAll('.mpstage > svg.mplines path')].map(x => x.getAttribute('d')).join('|');
    await ev(() => { window.__seen = new Set(); const t0 = performance.now(), tick = () => { const s = MP.root.querySelector('.mpstage > svg.mplines'); if (s) window.__seen.add([...s.querySelectorAll('path')].map(x => x.getAttribute('d')).join('|')); if (performance.now() - t0 < 1500) requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
    await dirBtn('Right'); await sleep(1600);
    const kinds = await ev(() => window.__seen.size), d3 = await ev(lines);
    await ev(() => drawMap()); await sleep(50); const d4 = await ev(lines);
    /* more than the start and end drawings: the lines moved in between */ if (!(kinds > 2 && d3 === d4)) throw new Error(JSON.stringify({ kinds, same34: d3 === d4 })); return true; });
  await check('A new idea grows out of its parent (starts at the parent centre, scale .6, transparent)', async () => {
    await ev(() => { const id = Object.keys(MP.doc.nodes).find(k => MP.doc.nodes[k].text === 'Book'); mpSelect(id, false); }); await sleep(100);
    const before = await ev(() => Object.keys(MP.doc.nodes)); await ev(() => mpAdd('child')); await sleep(30);
    const r = await ev(before => { const id = Object.keys(MP.doc.nodes).find(k => !before.includes(k)), el = MP.root.querySelector(`.mpnode[data-id="${id}"]`), a = el && el.getAnimations()[0];
      const k0 = a && a.effect.getKeyframes()[0]; return { has: !!a, t: k0 && String(k0.transform), o: k0 && k0.opacity }; }, before);
    await p.keyboard.press('Escape'); await sleep(500);
    if (!(r.has && /scale\(0?\.6\)/.test(r.t) && +r.o === 0)) throw new Error(JSON.stringify(r)); return true; });
  await check('Folding and unfolding a branch: unfolded ideas grow back out of their parent', async () => {
    await ev(() => { const id = Object.keys(MP.doc.nodes).find(k => MP.doc.nodes[k].text === 'Book'); mpSelect(id, false); mpFold(id); }); await sleep(600);
    const folded = await ev(() => MP.root.querySelectorAll('.mpstage > .mpnode').length);
    await ev(() => { const id = Object.keys(MP.doc.nodes).find(k => MP.doc.nodes[k].text === 'Book'); mpFold(id); }); await sleep(30);
    const r = await ev(() => [...MP.root.querySelectorAll('.mpstage > .mpnode')].map(el => { const a = el.getAnimations()[0]; return a ? String(a.effect.getKeyframes()[0].transform) : ''; }).filter(Boolean));
    const open = await ev(() => MP.root.querySelectorAll('.mpstage > .mpnode').length); await sleep(600);
    if (!(open > folded && r.some(t => /scale\(0?\.6\)/.test(t)))) throw new Error(JSON.stringify({ folded, open, r })); return true; });
  await check('Reduced motion: no glide', async () => {
    await ev(() => setMotionPref('reduce')); await dirBtn('Radial'); await sleep(30);
    const n = await ev(() => [...MP.root.querySelectorAll('.mpstage > .mpnode')].filter(el => el.getAnimations().some(a => !(a instanceof CSSTransition))).length);
    await ev(() => setMotionPref('device')); if (n !== 0) throw new Error(String(n)); return true; });
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  await b.close(); process.exit(results.every(r => r[0]) ? 0 : 1);
})();
