// #112: dragging a card snaps it to other cards' edges within 6 screen px, at any zoom, with one thin guide; Alt
// drags freely; a matching gap snaps and shows its size; guides fade out on drop. Usage: node test/board-snap.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof started !== 'undefined' && started && S && S.cards, { timeout: 60000 }); await sleep(800);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ev = (f, ...a) => p.evaluate(f, ...a);
  const setup = (zoom = 1, extra = false) => ev(async ([zoom, extra]) => { const bd = makeCard('board', firstSpace(), { title: 'Snap ' + Math.random(), x: 60, y: 60 }); openBoard(bd.id); setZoom(zoom);
    const a = makeCard('note', bd.id, { x: 200, y: 100, w: 200, text: 'Fixed' }), m = makeCard('note', bd.id, { x: 520, y: 400, w: 100, text: 'Mover' });
    const out = { a: a.id, m: m.id };
    if (extra) { out.l = makeCard('note', bd.id, { x: 200, y: 700, w: 120, text: 'L1' }).id; out.r = makeCard('note', bd.id, { x: 400, y: 700, w: 120, text: 'L2' }).id; } /* a gap of 80 between them */
    await saveNow(); render(); const w = $('#wrap'); w.scrollLeft = 0; w.scrollTop = 0; await new Promise(r => setTimeout(r, 250)); return out; }, [zoom, extra]);
  const at = id => ev(id => { const r = document.querySelector(`.card[data-id="${id}"]`).getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }, id);
  /* grab the mover by its top strip (not its text), move to screen (tx, ty) for its left/top edge, keep holding */
  const drag = async (id, tx, ty, alt) => { const r = await at(id), gx = r.x + r.w / 2, gy = r.y + 6; await p.mouse.move(gx, gy); await p.mouse.down();
    await p.mouse.move(gx + 10, gy + 10, { steps: 3 }); if (alt) await p.keyboard.down('Alt'); await p.mouse.move(tx + (gx - r.x), ty + (gy - r.y), { steps: 8 }); await sleep(80); };
  const guides = () => ev(() => ({ v: document.querySelectorAll('#snapguides .sgv').length, h: document.querySelectorAll('#snapguides .sgh').length, gaps: [...document.querySelectorAll('#snapguides .sgap')].map(e => e.textContent) }));
  let ids = await setup(1);
  let A = await at(ids.a);
  await check('Drag a card to 4px right of another\'s left edge: one vertical guide shows while dragging', async () => { await drag(ids.m, A.x + 4, A.y + 240); const g = await guides(); if (g.v !== 1) throw new Error(JSON.stringify(g)); return true; });
  await check('…and on drop it has snapped: same x as the other card', async () => { await p.mouse.up(); await sleep(400); const x = await ev(ids => [S.cards[ids.a].x, S.cards[ids.m].x], ids); if (x[0] !== x[1]) throw new Error(x.join(' vs ')); return true; });
  await check('Guides fade out on drop and are gone', async () => { await sleep(400); return ev(() => !document.querySelector('#snapguides')); });
  await check('The guide uses the --guide colour, not the accent, and is 1 screen px', async () => { await drag(ids.m, A.x + 3, A.y + 300); const r = await ev(() => { const g = document.querySelector('#snapguides .sguide'); const cs = getComputedStyle(g); return [cs.backgroundColor, g.getBoundingClientRect().width, getComputedStyle(document.documentElement).getPropertyValue('--guide').trim()]; });
    await p.mouse.up(); await sleep(400); if (/241, 90, 36/.test(r[0]) || Math.abs(r[1] - 1) > 0.2) throw new Error(JSON.stringify(r)); return true; });
  ids = await setup(1); A = await at(ids.a);
  await check('With Alt held it does not snap (lands 4px off)', async () => { await drag(ids.m, A.x + 4, A.y + 240, true); const g = await guides(); await p.mouse.up(); await p.keyboard.up('Alt'); await sleep(400);
    const x = await ev(ids => [S.cards[ids.a].x, S.cards[ids.m].x, Object.values(S.cards).filter(c => c.board === cur && !c.trashed).length], ids); if (x[1] - x[0] !== 4 || g.v) throw new Error(JSON.stringify([x, g])); return true; });
  ids = await setup(1); A = await at(ids.a);
  await check('Far away (30px off): no snap, no guide', async () => { await drag(ids.m, A.x + 30, A.y + 240); const g = await guides(); await p.mouse.up(); await sleep(300);
    const x = await ev(ids => S.cards[ids.m].x - S.cards[ids.a].x, ids); if (x !== 30 || g.v) throw new Error(JSON.stringify([x, g])); return true; });
  ids = await setup(0.5); A = await at(ids.a);
  await check('At 50% zoom the 6px reach is in screen pixels: 5 screen px snaps, 9 does not', async () => {
    await drag(ids.m, A.x + 5, A.y + 150); await p.mouse.up(); await sleep(300); const d1 = await ev(ids => S.cards[ids.m].x - S.cards[ids.a].x, ids);
    await drag(ids.m, A.x + 9, A.y + 150); await p.mouse.up(); await sleep(300); const d2 = await ev(ids => S.cards[ids.m].x - S.cards[ids.a].x, ids);
    if (d1 !== 0 || Math.abs(d2 - 18) > 1) throw new Error(d1 + ' / ' + d2); return true; });
  ids = await setup(1, true);
  await check('A gap that matches the gap between two cards snaps and shows its size', async () => { const R = await at(ids.r), m = await at(ids.m);
    await drag(ids.m, R.x + R.w + 83, R.y + 2); const g = await guides(); await p.mouse.up(); await sleep(300);
    const x = await ev(ids => S.cards[ids.m].x - S.cards[ids.r].x - document.querySelector(`.card[data-id="${ids.r}"]`).offsetWidth, ids);
    if (x !== 80 || !g.gaps.includes('80')) throw new Error(JSON.stringify([x, g])); return true; });
  await check('A selection of two cards snaps as one box', async () => { ids = await setup(1, true); await ev(ids => setMsel([ids.l, ids.r]), ids); await sleep(150); A = await at(ids.a); const L = await at(ids.l);
    await drag(ids.l, A.x + 3, L.y - 100); const g = await guides(); await p.mouse.up(); await sleep(300); const x = await ev(ids => [S.cards[ids.a].x, S.cards[ids.l].x, S.cards[ids.r].x], ids);
    if (x[0] !== x[1] || x[2] - x[1] !== 200 || g.v !== 1) throw new Error(JSON.stringify([x, g])); return true; });
  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
