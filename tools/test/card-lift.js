// #71: pick up and drop. Usage: node test/card-lift.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.setRequestInterception(true); p.on('request', r => /^(http:\/\/localhost|data:|blob:)/.test(r.url()) ? r.continue() : r.abort());
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('saveme.previews', 'off'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }); await sleep(800);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ids = await p.evaluate(async () => { const bd = makeCard('board', cur, { title: 'Lift test' }); save(); openBoard(bd.id); await new Promise(r => setTimeout(r, 300));
    const a = makeCard('note', cur, { x: 80, y: 80, text: 'Mover' }), b2 = makeCard('note', cur, { x: 80, y: 300, text: 'Second' });
    const box = makeCard('board', cur, { x: 600, y: 80, title: 'Inbox' }), fr = makeCard('frame', cur, { x: 560, y: 360, w: 420, h: 300, title: 'Area' });
    save(); render(); setZoom(1); $('#wrap').scrollLeft = 0; $('#wrap').scrollTop = 0; return { a: a.id, b: b2.id, box: box.id, fr: fr.id }; });
  await sleep(600);
  const centre = id => p.evaluate(id => { const r = document.querySelector(`#canvas .card[data-id="${id}"]`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + Math.min(20, r.height / 2) }; }, id);
  const scaleOf = id => p.evaluate(id => { const el = document.querySelector(`#canvas .card[data-id="${id}"]`); const t = getComputedStyle(el).transform; return t === 'none' ? 1 : Math.round(new DOMMatrixReadOnly(t).a * 1000) / 1000; }, id);
  await check('While dragging, the card lifts (scale 1.02, shadow, grabbing); after the drop it settles to 1 and its saved x/y are where it was dropped', async () => {
    const c = await centre(ids.a); await p.mouse.move(c.x, c.y); await p.mouse.down(); await p.mouse.move(c.x + 40, c.y + 30, { steps: 4 }); await p.keyboard.down('Alt') /* #112: Alt drags freely (no snap), so it lands exactly where dropped */; await p.mouse.move(c.x + 120, c.y + 60, { steps: 6 }); await sleep(80);
    const during = { s: await scaleOf(ids.a), cur: await p.evaluate(id => getComputedStyle(document.querySelector(`#canvas .card[data-id="${id}"]`)).cursor, ids.a) };
    await p.mouse.up(); await p.keyboard.up('Alt'); await sleep(40); const settling = await p.evaluate(id => document.querySelector(`#canvas .card[data-id="${id}"]`).getAnimations().length, ids.a);
    await sleep(500); const after = await scaleOf(ids.a);
    const pos = await p.evaluate(id => { const c = S.cards[id], el = document.querySelector(`#canvas .card[data-id="${id}"]`); return { x: c.x, y: c.y, l: parseFloat(el.style.left), t: parseFloat(el.style.top) }; }, ids.a);
    if (!(during.s === 1.02 && during.cur === 'grabbing' && settling >= 1 && after === 1 && pos.x === 200 && pos.y === 140 && pos.l === pos.x && pos.t === pos.y)) throw new Error(JSON.stringify({ during, settling, after, pos })); return true; });
  await check('Dragging a card over a board card highlights that board card (selection ring); dropping moves the card into it (count +1) and the board card pulses', async () => {
    const n0 = await p.evaluate(id => Object.values(S.cards).filter(c => c.board === id).length, ids.box);
    const c = await centre(ids.b), t = await centre(ids.box);
    await p.mouse.move(c.x, c.y); await p.mouse.down(); await p.mouse.move(c.x + 30, c.y, { steps: 3 }); await p.mouse.move(t.x, t.y + 10, { steps: 10 }); await sleep(100);
    const hl = await p.evaluate(id => { const el = document.querySelector(`#canvas .card[data-id="${id}"]`), cs = getComputedStyle(el); return { drop: el.classList.contains('drop'), outline: cs.outlineStyle + ' ' + cs.outlineWidth }; }, ids.box);
    await p.mouse.up(); await sleep(60); const pulse = await p.evaluate(id => { const el = document.querySelector(`#canvas .card[data-id="${id}"]`); return el ? el.getAnimations().length : -1; }, ids.box);
    await sleep(400); const n1 = await p.evaluate(id => Object.values(S.cards).filter(c => c.board === id).length, ids.box);
    if (!(hl.drop && /solid 2px/.test(hl.outline) && n1 === n0 + 1 && pulse >= 1)) throw new Error(JSON.stringify({ hl, pulse, n0, n1 })); return true; });
  await check('A card dragged over a frame that would take it: the frame shows the ring and a soft tint, then pulses on drop', async () => {
    const c = await centre(ids.a), f = await p.evaluate(id => { const r = document.querySelector(`#canvas .card[data-id="${id}"]`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, ids.fr);
    await p.mouse.move(c.x, c.y); await p.mouse.down(); await p.mouse.move(c.x + 30, c.y, { steps: 3 }); await p.mouse.move(f.x, f.y - 40, { steps: 10 }); await sleep(100);
    const on = await p.evaluate(id => { const el = document.querySelector(`#canvas .card[data-id="${id}"]`), cs = getComputedStyle(el); return { cls: el.classList.contains('fdrop'), outline: cs.outlineStyle }; }, ids.fr);
    await p.mouse.up(); await sleep(60); const pulse = await p.evaluate(id => document.querySelector(`#canvas .card[data-id="${id}"]`).getAnimations().length, ids.fr);
    await sleep(400); const left = await p.evaluate(() => document.querySelectorAll('#canvas .fdrop, #canvas .lifted').length);
    if (!(on.cls && on.outline === 'solid' && pulse >= 1 && left === 0)) throw new Error(JSON.stringify({ on, pulse, left })); return true; });
  await check('Several selected cards move together and all lift', async () => {
    const extra = await p.evaluate(() => { const x = makeCard('note', cur, { x: 80, y: 520, text: 'Third' }); save(); render(); return x.id; }); await sleep(300);
    await p.evaluate((a, x) => { select(null); setMsel([a, x]); }, ids.a, extra); await sleep(100);
    const c = await centre(extra); await p.mouse.move(c.x, c.y); await p.mouse.down(); await p.mouse.move(c.x + 30, c.y + 10, { steps: 3 }); await p.mouse.move(c.x + 60, c.y + 20, { steps: 4 }); await sleep(80);
    const s = [await scaleOf(ids.a), await scaleOf(extra)]; await p.mouse.up(); await sleep(500); const s2 = [await scaleOf(ids.a), await scaleOf(extra)];
    if (!(s[0] === 1.02 && s[1] === 1.02 && s2[0] === 1 && s2[1] === 1)) throw new Error(JSON.stringify({ s, s2 })); return true; });
  await check('Reduced motion: no lift transform, no settle animation', async () => {
    await p.evaluate(() => { setMotionPref('reduce'); select(null); setMsel([]); });
    const c = await centre(ids.a); await p.mouse.move(c.x, c.y); await p.mouse.down(); await p.mouse.move(c.x + 30, c.y + 30, { steps: 5 }); await sleep(60);
    const s = await scaleOf(ids.a); await p.mouse.up(); await sleep(30); const n = await p.evaluate(id => document.querySelector(`#canvas .card[data-id="${id}"]`).getAnimations().filter(a => a instanceof CSSTransition ? /^(transform|scale|translate)$/.test(a.transitionProperty) : true) /* fades are fine under reduced motion; movement is not */.map(a => a.constructor.name + ":" + (a.transitionProperty || "") + ":" + a.effect.getTiming().duration), ids.a);
    await p.evaluate(() => setMotionPref('device'));
    if (!(s === 1 && n.length === 0)) throw new Error(JSON.stringify({ s, n })); return true; });
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  await b.close(); process.exit(results.every(r => r[0]) ? 0 : 1);
})();
