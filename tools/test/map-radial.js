// Map → Radial: the ideas are arranged around the centre idea (not in one column), also after ideas were dragged
// (which pins every position). Undo brings back the old positions. Usage: node test/map-radial.js [appUrl] [shotDir]
const path = require('path'), fs = require('fs'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3]; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ring = () => p.evaluate(() => { // angles and distances of the centre idea's children, from the boxes on screen
    const box = id => { const e = [...document.querySelectorAll('.mpnode')].find(x => x.dataset.id === id) || null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
    const t = mpTree(MP.doc), c = box(MP.doc.rootId), kids = t.children.get(MP.doc.rootId) || [];
    const pts = kids.map(box), ang = pts.map(q => Math.atan2(q.y - c.y, q.x - c.x)).sort((a, b) => a - b), d = pts.map(q => Math.hypot(q.x - c.x, q.y - c.y));
    let gap = 0; for (let i = 0; i < ang.length; i++) gap = Math.max(gap, ((ang[(i + 1) % ang.length] - ang[i]) + 2 * Math.PI) % (2 * Math.PI) || 2 * Math.PI);
    return { n: kids.length, spread: 2 * Math.PI - gap, dmin: Math.min(...d), dmax: Math.max(...d), xs: new Set(pts.map(q => Math.round(q.x / 10))).size }; });
  await p.click('#viewSwitch [data-tool-tab="map"]'); await sleep(300); await p.click('#toolView .tvnew, #toolView .tvemptynew'); await sleep(700);
  await p.keyboard.type('Centre'); await p.keyboard.press('Tab'); await p.keyboard.type('A');
  for (const t of ['B', 'C', 'D', 'E', 'F']) { await p.keyboard.press('Enter'); await p.keyboard.press('Enter'); await p.keyboard.type(t); }
  await p.keyboard.press('Enter'); await sleep(300);
  const hasDataId = await p.evaluate(() => !!document.querySelector('.mpnode[data-id]'));
  if (!hasDataId) await p.evaluate(() => { const L = MP.L; document.querySelectorAll('.mpnode').forEach(e => { const id = Object.keys(MP.doc.nodes).find(k => MP.doc.nodes[k].text === e.textContent.trim()); if (id) e.dataset.id = id; }); });
  await check('Radial on a new map: the six ideas go all the way round the centre idea, at about the same distance', async () => {
    await p.evaluate(() => [...document.querySelectorAll('.mpbar .vbtn')].find(x => /Radial/.test(x.textContent)).click()); await sleep(400);
    await p.evaluate(() => document.querySelectorAll('.mpnode').forEach(e => { if (!e.dataset.id) { const id = Object.keys(MP.doc.nodes).find(k => MP.doc.nodes[k].text === e.textContent.trim()); if (id) e.dataset.id = id; } }));
    const r = await ring(); if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, 'map-radial-1.png') }); }
    if (!(r.n === 6 && r.spread > Math.PI * 1.4 && r.dmax / r.dmin < 1.6 && r.xs >= 3)) throw new Error(JSON.stringify(r)); return true; });
  await check('After dragging an idea (positions pinned) in → Right, Radial still arranges them in a circle, not in one column', async () => {
    await p.evaluate(() => [...document.querySelectorAll('.mpbar .vbtn')].find(x => /Right/.test(x.textContent)).click()); await sleep(300);
    await p.evaluate(() => { mpPinAll(); const id = Object.keys(MP.doc.nodes).find(k => MP.doc.nodes[k].text === 'C'); MP.doc.nodes[id].x += 40; mpQueue(); drawMap(); });
    await sleep(300);
    await p.evaluate(() => [...document.querySelectorAll('.mpbar .vbtn')].find(x => /Radial/.test(x.textContent)).click()); await sleep(400);
    await p.evaluate(() => document.querySelectorAll('.mpnode').forEach(e => { if (!e.dataset.id) { const id = Object.keys(MP.doc.nodes).find(k => MP.doc.nodes[k].text === e.textContent.trim()); if (id) e.dataset.id = id; } }));
    const r = await ring(); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'map-radial-2.png') });
    if (!(r.spread > Math.PI * 1.4 && r.xs >= 3)) throw new Error(JSON.stringify(r)); return true; });
  await check('Undo after choosing Radial brings back the pinned positions', async () => {
    const before = await p.evaluate(() => Object.values(MP.doc.nodes).every(n => !Number.isFinite(n.x)));
    await p.evaluate(() => mpHistory('undo')); await sleep(400);
    return before && await p.evaluate(() => Object.values(MP.doc.nodes).some(n => Number.isFinite(n.x))); });
  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
