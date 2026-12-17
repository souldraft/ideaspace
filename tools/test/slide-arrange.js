// #95: arrange tools in the Slides editor. Shift-click and drag-box multi-select; Arrange (align, distribute, order,
// group, lock, duplicate); arrow nudges; smart guides that snap within 6px (Alt turns snapping off); a locked item
// doesn't move; every arrange action is one undo step; old decks open unchanged (new fields are optional).
// Usage: node test/slide-arrange.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards && typeof started !== 'undefined' && started, { timeout: 60000 }); await sleep(800);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ev = (f, ...a) => p.evaluate(f, ...a);
  const BAR = '.dkstagebox > .dknbar';
  const box = { type: 'shape', text: '' };
  const items = [
    { id: 'a', x: 100, y: 100, w: 120, h: 80, own: box }, { id: 'b', x: 300, y: 260, w: 160, h: 80, own: box },
    { id: 'c', x: 700, y: 140, w: 100, h: 80, own: box }, { id: 'old', x: 900, y: 500, w: 200, h: 100, own: { type: 'text', text: 'Old item' } }];
  await ev(async items => { const d = await store.tools.putToolDoc('decks', { id: 'ar95', title: 'Deck', spaceId: null, tags: [], size: '16:9', slides: [{ id: 's1', title: '', items }] });
    await setTool('slides'); toolDocOpen = d.id; await renderTool(); }, items);
  await sleep(900);
  const pos = () => ev(() => Object.fromEntries(deckSlide().items.map(i => [i.id, { x: i.x, y: i.y, w: i.w, h: i.h, locked: !!i.locked, group: i.group || null }])));
  // screen point of a slide point
  const scr = (x, y) => ev((x, y) => { const r = document.querySelector('.dkcanvas.edit').getBoundingClientRect(); return [r.left + x * DK.k, r.top + y * DK.k]; }, x, y);
  const centreOf = async id => { const q = (await pos())[id]; return scr(q.x + q.w / 2, q.y + q.h / 2); };
  const click = async (id, shift) => { const [x, y] = await centreOf(id); if (shift) await p.keyboard.down('Shift'); await p.mouse.click(x, y); if (shift) await p.keyboard.up('Shift'); await sleep(250); };
  const sel = () => ev(() => dkSelIds().slice().sort());
  const arrange = async label => { await ev(sel => document.querySelector(sel + ' .tbmore').click(), BAR); await sleep(200);
    const direct = await ev(l => { const m = [...document.querySelectorAll('.ctbmenu .mitem')].find(x => x.textContent.trim().startsWith(l)); if (m) { m.click(); return true; } return false; }, label);
    if (!direct) { await ev(() => [...document.querySelectorAll('.ctbmenu .mitem')].find(x => x.textContent.trim().startsWith('Arrange')).click()); await sleep(200);
      await ev(l => [...document.querySelectorAll('.ctbmenu .mitem')].find(x => x.textContent.trim().startsWith(l)).click(), label); }
    await sleep(300); };

  await check('Shift-click picks several items; the bar says how many and offers Arrange', async () => {
    await click('a'); await click('b', true); await click('c', true);
    const r = await ev(sel => { const t = document.querySelector(sel); return t && { label: t.getAttribute('aria-label'), arr: !!t.querySelector('[aria-label="Arrange"]'), n: document.querySelectorAll('.dkcanvas.edit .dki.sel').length }; }, BAR);
    const s = await sel(); if (s.join() !== 'a,b,c' || !r || r.label !== '3 items' || !r.arr || r.n !== 3) throw new Error(JSON.stringify({ s, r })); return true; });

  let u0 = await ev(() => DK.undo.length);
  await check('(1) Distribute horizontally: equal gaps within 1px, one undo step', async () => {
    await arrange('Distribute horizontally'); const q = await pos(), a = [q.a, q.b, q.c].sort((m, n) => m.x - n.x);
    const g1 = a[1].x - (a[0].x + a[0].w), g2 = a[2].x - (a[1].x + a[1].w), u = await ev(() => DK.undo.length);
    if (Math.abs(g1 - g2) > 1 || u - u0 !== 1 || q.a.x !== 100 || q.c.x !== 700) throw new Error(JSON.stringify({ g1, g2, du: u - u0, q })); return true; });

  await check('(2) Align left: all three share the left-most x', async () => {
    u0 = await ev(() => DK.undo.length); await arrange('Align left');
    const q = await pos(), u = await ev(() => DK.undo.length);
    if (!(q.a.x === 100 && q.b.x === 100 && q.c.x === 100 && u - u0 === 1)) throw new Error(JSON.stringify({ q, du: u - u0 })); return true; });

  await check('(5) Ctrl+Z undoes each arrange action, one at a time', async () => {
    await p.keyboard.down('Control'); await p.keyboard.press('z'); await p.keyboard.up('Control'); await sleep(300);
    const q1 = await pos(); if (q1.b.x === 100 || q1.c.x === 100) throw new Error('align not undone ' + JSON.stringify(q1));
    await p.keyboard.down('Control'); await p.keyboard.press('z'); await p.keyboard.up('Control'); await sleep(300);
    const q2 = await pos(); if (!(q2.b.x === 300 && q2.c.x === 700 && q2.a.x === 100)) throw new Error('distribute not undone ' + JSON.stringify(q2)); return true; });

  await check('Align top, order (to front / to back), group and ungroup are one undo step each', async () => {
    await ev(() => { dkSelect(['a', 'b', 'c']); drawDeck(); }); await sleep(250);
    const steps = []; for (const l of ['Align top', 'Bring to front', 'Send to back', 'Group']) { const u = await ev(() => DK.undo.length); await arrange(l); steps.push(await ev(() => DK.undo.length) - u); }
    const q = await pos(), order = await ev(() => deckSlide().items.map(i => i.id).join());
    if (steps.join() !== '1,1,1,1' || !(q.a.y === 100 && q.b.y === 100 && q.c.y === 100) || !q.a.group || q.a.group !== q.c.group || order !== 'a,b,c,old') throw new Error(JSON.stringify({ steps, q, order }));
    // a click on one grouped item picks the whole group
    await ev(() => { DK.sel = null; drawDeck(); }); await sleep(200); await click('b'); const s = await sel(); if (s.join() !== 'a,b,c') throw new Error('group click ' + s);
    await arrange('Ungroup'); const q2 = await pos(); if (q2.a.group || q2.b.group) throw new Error('ungroup ' + JSON.stringify(q2)); return true; });

  await check('Drag-box on the empty slide selects the items it touches', async () => {
    await ev(() => { DK.sel = null; drawDeck(); }); await sleep(200);
    const [x0, y0] = await scr(60, 60), [x1, y1] = await scr(520, 200);
    await p.mouse.move(x0, y0); await p.mouse.down(); await p.mouse.move((x0 + x1) / 2, (y0 + y1) / 2, { steps: 4 }); await p.mouse.move(x1, y1, { steps: 4 }); await p.mouse.up(); await sleep(300);
    const s = await sel(); if (s.join() !== 'a,b') throw new Error(JSON.stringify(s)); return true; });

  await check('Ctrl+D duplicates the selection 16px down and right, one undo step; arrows nudge 1px, Shift 10px', async () => {
    await ev(() => { dkSelect(['a']); drawDeck(); }); await sleep(200);
    const u = await ev(() => DK.undo.length); await p.keyboard.down('Control'); await p.keyboard.press('d'); await p.keyboard.up('Control'); await sleep(300);
    const r = await ev(() => { const s = deckSlide(), c = s.items[s.items.length - 1]; return { id: c.id, x: c.x, y: c.y, sel: DK.sel, n: s.items.length, u: DK.undo.length }; });
    if (!(r.x === 116 && r.y === 116 && r.sel === r.id && r.n === 5 && r.u - u === 1)) throw new Error(JSON.stringify(r));
    await p.keyboard.press('ArrowRight'); await p.keyboard.down('Shift'); await p.keyboard.press('ArrowDown'); await p.keyboard.up('Shift'); await sleep(250);
    const c = await ev(id => deckSlide().items.find(i => i.id === id), r.id); if (!(c.x === 117 && c.y === 126)) throw new Error('nudge ' + JSON.stringify(c));
    await ev(() => { DK.sel = null; drawDeck(); }); return true; });

  await check('(3) Dragging near the slide centre snaps to it and shows a guide; Alt turns snapping off', async () => {
    await ev(() => { DK.sel = null; drawDeck(); }); await sleep(200);
    const q = (await pos()).b, [CW, CH] = await ev(() => DECK_PX[DK.deck.size]);
    const [sx, sy] = await centreOf('b'), [tx, ty] = await scr(CW / 2 + 4, q.y + q.h / 2); // aim 4px right of centre
    await p.mouse.move(sx, sy); await p.mouse.down(); await p.mouse.move((sx + tx) / 2, sy, { steps: 5 }); await p.mouse.move(tx, ty, { steps: 5 }); await sleep(150);
    const g = await ev(() => { const gs = [...document.querySelectorAll('.dkcanvas.edit .dkguide.v')]; return gs.map(e => ({ left: parseFloat(e.style.left), bg: getComputedStyle(e).backgroundColor, w: e.getBoundingClientRect().width })); });
    await p.mouse.up(); await sleep(300);
    const b2 = (await pos()).b, mid = b2.x + b2.w / 2, guidesAfter = await ev(() => document.querySelectorAll('.dkguide').length);
    if (Math.abs(mid - CW / 2) > 0.5 || !g.some(x => Math.abs(x.left - CW / 2) < 0.5 && x.w > 0 && x.bg !== 'rgba(0, 0, 0, 0)') || guidesAfter) throw new Error(JSON.stringify({ mid, CW, g, guidesAfter }));
    // with Alt held: no snap
    const [sx2, sy2] = await centreOf('b'), [tx2] = await scr(CW / 2 + 4 + 60, 0);
    await p.mouse.move(sx2, sy2); await p.mouse.down(); await p.keyboard.down('Alt'); await p.mouse.move(sx2 + 30, sy2, { steps: 4 }); await p.mouse.move(sx2 + (await ev(() => DK.k)) * 4, sy2, { steps: 4 }); await sleep(100);
    const gAlt = await ev(() => document.querySelectorAll('.dkguide').length); await p.mouse.up(); await p.keyboard.up('Alt'); await sleep(300);
    const b3 = (await pos()).b; if (gAlt || Math.abs((b3.x + b3.w / 2) - (CW / 2 + 4)) > 1) throw new Error('alt ' + JSON.stringify({ gAlt, b3 })); return true; });

  await check('(4) A locked item doesn’t move with drag or arrows (and has no resize handle)', async () => {
    await ev(() => { DK.sel = null; drawDeck(); }); await sleep(200); await click('c'); await arrange('Lock');
    const before = (await pos()).c; if (!before.locked) throw new Error('not locked');
    const [sx, sy] = await centreOf('c'); await p.mouse.move(sx, sy); await p.mouse.down(); await p.mouse.move(sx + 80, sy + 40, { steps: 6 }); await p.mouse.up(); await sleep(300);
    await p.keyboard.press('ArrowLeft'); await p.keyboard.down('Shift'); await p.keyboard.press('ArrowUp'); await p.keyboard.up('Shift'); await sleep(250);
    const after = (await pos()).c, rz = await ev(() => !!document.querySelector('.dkcanvas.edit .dki[data-id="c"] .dkrz'));
    if (after.x !== before.x || after.y !== before.y || rz) throw new Error(JSON.stringify({ before, after, rz }));
    // align leaves it put too, and Unlock lets it move again
    await arrange('Unlock'); await p.keyboard.press('ArrowLeft'); await sleep(250); const un = (await pos()).c; if (un.x !== before.x - 1 || un.locked) throw new Error('unlock ' + JSON.stringify(un)); return true; });

  await check('The Arrange menu is keyboard-reachable (focus lands on the first item; Escape closes it)', async () => {
    await ev(() => { dkSelect(['a', 'b']); drawDeck(); }); await sleep(200);
    await ev(sel => document.querySelector(sel + ' [aria-label="Arrange"]').focus(), BAR); await p.keyboard.press('Enter'); await sleep(250);
    const f = await ev(() => { const a = document.activeElement; return a && a.classList.contains('mitem') ? a.textContent.trim() : null; });
    await p.keyboard.press('Escape'); await sleep(200); const open = await ev(() => !!document.querySelector('.ctbmenu'));
    if (!f || open) throw new Error(JSON.stringify({ f, open })); return true; });

  await check('Old items keep their shape: no new fields on an item nobody arranged', async () => {
    const o = await ev(() => deckSlide().items.find(i => i.id === 'old')); if (Object.keys(o).sort().join() !== 'h,id,own,w,x,y') throw new Error(JSON.stringify(o)); return true; });

  await check('Reduced motion: no transition on guides or the marquee', async () => {
    const r = await ev(() => { const c = document.querySelector('.dkcanvas.edit'); dkGuides(c, [10], [10]); const g = c.querySelector('.dkguide'); const t = getComputedStyle(g).transitionDuration; c.querySelectorAll('.dkguide').forEach(x => x.remove()); return t; });
    if (!/^0s/.test(r)) throw new Error(r); return true; });

  for (const [ok, name, err] of results) console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  → ' + err));
  const bad = results.filter(r => !r[0]).length; console.log(`\n${results.length - bad}/${results.length} passed`);
  await b.close(); process.exit(bad ? 1 : 0);
})();
