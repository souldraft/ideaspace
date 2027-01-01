// Card editing on the board: one click selects, double-click / double-tap / Enter starts typing, Esc and a click
// outside stop it; whatever you press on comes to the top (and stays); the right-click card menu.
// Usage: node test/editing.js [appUrl] [shotDir]
const path = require('path'), fs = require('fs'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3];
const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
  await p.setViewport({ width: 1280, height: 820 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const shot = async n => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n) }); } };
  const ev = (f, ...a) => p.evaluate(f, ...a);
  const ids = await ev(async () => {
    const bd = makeCard('board', firstSpace(), { title: 'Editing', x: 60, y: 60 });
    const A = makeCard('note', bd.id, { x: 120, y: 120, w: 300, text: 'Lower card with quite a lot of text that runs\nover several lines\nso the top card covers part of it' });
    const B = makeCard('note', bd.id, { x: 260, y: 150, w: 300, text: 'Upper card' });
    await saveNow(); openBoard(bd.id); return { bd: bd.id, A: A.id, B: B.id };
  });
  await sleep(600);
  const box = id => ev(id => { const r = document.querySelector(`.card[data-id="${id}"]`).getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }, id);
  const typingIn = id => ev(id => { const a = document.activeElement, el = document.querySelector(`.card[data-id="${id}"]`); return !!(el && el.contains(a) && a.matches('textarea, input') && el.classList.contains('typing')); }, id);
  const a = await box(ids.A), ptA = { x: a.x + 40, y: a.y + 20 }; // a part of A that B does not cover

  const edgeOf = id => ev(id => { const el = document.querySelector(`.card[data-id="${id}"]`), r = el.getBoundingClientRect(); for (let y = r.bottom - 2; y > r.top; y -= 2) for (let x = r.left + 1; x < r.right; x += 2) if (document.elementFromPoint(x, y) === el) return { x, y }; return null; }, id); // a bare spot (near the bottom: the top grows a heading line once selected) on the card, not a field
  await check('One click on a card’s edge selects it: no typing, no Done button', async () => {
    const eA = await edgeOf(ids.A); await p.mouse.click(eA.x, eA.y); await sleep(250);
    const r = await ev(id => ({ sel: selected === id, textBar: [...document.querySelectorAll(`.card[data-id="${id}"] .ctb .tbdone` /* #91: Aa and align always show; the typing bar is marked by Done */)].some(x => x.offsetParent) }), ids.A);
    return r.sel && !r.textBar && !(await typingIn(ids.A)); });
  await check('The card you press on comes to the top, and stays there', async () => ev(ids => S.cards[ids.A].z > S.cards[ids.B].z && +document.querySelector(`.card[data-id="${ids.A}"]`).style.zIndex > +document.querySelector(`.card[data-id="${ids.B}"]`).style.zIndex, ids));
  await check('Coming to the top is not an undo step', async () => {
    await ev(id => { S.cards[id].color = 'pink'; save(); }, ids.B); await sleep(500);
    await p.mouse.click(ptA.x, ptA.y + 5); await sleep(300);
    await ev(() => undo()); await sleep(500);
    return ev(ids => S.cards[ids.B].color !== 'pink' && S.cards[ids.A].z > S.cards[ids.B].z, ids); });
  await check('Double-click starts typing and shows the text bar (Text style, Align, Done)', async () => {
    await p.mouse.click(ptA.x, ptA.y, { clickCount: 1 }); await sleep(80); await p.mouse.click(ptA.x, ptA.y, { clickCount: 2 }); await sleep(300);
    const bar = await ev(id => [...document.querySelectorAll(`.card[data-id="${id}"] .ctb > *`)].filter(x => x.offsetParent).map(x => x.getAttribute('aria-label') || x.textContent.trim()).join('|'), ids.A);
    if (!/Text style/.test(bar) || !/Align/.test(bar) || !/Done/.test(bar) || /More actions/.test(bar)) throw new Error(bar); // #91: size is inside Text style
    return typingIn(ids.A); });
  await check('Typing in the lower card: all of its text and its bar are fully visible (nothing on top)', async () => {
    await p.keyboard.type(' more'); await sleep(300); await shot('editing-1-lower-card-typing.png');
    return ev(id => {
      const el = document.querySelector(`.card[data-id="${id}"]`), parts = [document.activeElement, el.querySelector('.ctb')];
      return parts.every(x => { const r = x.getBoundingClientRect(); return [[.1, .3], [.9, .3], [.1, .7], [.9, .7], [.5, .5]].map(([fx, fy]) => [r.left + r.width * fx, r.top + r.height * fy])
        .every(([x0, y0]) => { const hit = document.elementFromPoint(x0, y0); return hit && el.contains(hit); }); }) && document.activeElement.value.includes(' more') && el.contains(document.activeElement); }, ids.A); });
  await check('Esc stops typing and keeps the card selected; Esc again deselects', async () => {
    await p.keyboard.press('Escape'); await sleep(150);
    const one = await ev(id => selected === id, ids.A) && !(await typingIn(ids.A));
    await p.keyboard.press('Escape'); await sleep(150);
    return one && await ev(() => selected === null); });
  await check('Enter on a selected card starts typing', async () => {
    await p.mouse.click(ptA.x, ptA.y); await sleep(500); await p.keyboard.press('Enter'); await sleep(200);
    return typingIn(ids.A); });
  await check('A click outside stops typing', async () => {
    await p.mouse.click(900, 650); await sleep(200); return !(await typingIn(ids.A)); });
  await check('#183: one click on a card’s text only selects it; typing then goes into the card (the first letters are never taken as shortcuts)', async () => {
    await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
    const t = await ev(id => { const f = document.querySelector(`.card[data-id="${id}"] textarea:not(.nhead):not(.nsub)`); const r = f.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, ids.A);
    await p.mouse.click(t.x, t.y); await sleep(250); const one = await typingIn(ids.A), n = await ev(() => Object.keys(S.cards).length); await p.keyboard.type('nt'); await sleep(200); return !one && typingIn(ids.A) && ev((id, n) => S.cards[id].text.endsWith('nt') && Object.keys(S.cards).length === n, ids.A, n); });
  await check('Clicking another card’s edge while typing stops typing and selects that card (without typing in it)', async () => {
    await ev(id => editCard(id), ids.A); await sleep(150);
    const eB = await edgeOf(ids.B); await p.mouse.click(eB.x, eB.y); await sleep(250);
    return ev(id => selected === id, ids.B) && !(await typingIn(ids.A)) && !(await typingIn(ids.B)); });
  await check('A brand-new empty card goes straight into typing', async () => {
    const id = await ev(() => { const before = new Set(Object.keys(S.cards)); addAtPoint({ x: 700, y: 400 }, 'note'); return Object.keys(S.cards).find(k => !before.has(k)); });
    await sleep(300); return id && typingIn(id); });
  await check('Right-click a card: a menu with Edit text, Bring to front, Send to back, Duplicate, Open in side peek, Copy for AI, Delete', async () => {
    await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
    const bb = await box(ids.B); await p.mouse.click(bb.x + bb.w - 30, bb.y + bb.h - 12, { button: 'right' }); await sleep(250);
    const items = await ev((x, y) => [...document.querySelectorAll('.cardmenu .cmi')].map(x => x.textContent).join('|') || ('hit: ' + document.elementFromPoint(x, y).className + ' / ' + (document.elementFromPoint(x, y).closest('.card') || {}).className), bb.x + bb.w - 30, bb.y + bb.h - 12);
    await shot('editing-2-card-menu.png');
    if (items !== 'Edit text|Bring to front|Send to back|Duplicate|Open in side peek|Copy for AI…|Delete') throw new Error(items);
    return ev(() => document.activeElement.classList.contains('cmi')); });
  await check('Send to back puts the card under the others; Bring to front puts it back on top', async () => {
    await ev(() => [...document.querySelectorAll('.cardmenu .cmi')].find(x => x.textContent === 'Send to back').click()); await sleep(200);
    const back = await ev(ids => S.cards[ids.B].z < S.cards[ids.A].z, ids);
    await shot('editing-3-sent-back.png');
    const hitB = await ev((x, y, id) => { const t = document.elementFromPoint(x, y); return (t.closest('.card') || {}).dataset ? t.closest('.card').dataset.id === id : t.id + '.' + t.className; }, (await box(ids.B)).x + (await box(ids.B)).w - 30, (await box(ids.B)).y + 20, ids.B);
    if (hitB !== true) throw new Error('after Send to back, the card is hidden: ' + hitB + ' z=' + await ev(id => S.cards[id].z, ids.B));
    const bb = await box(ids.B); await p.mouse.click(bb.x + bb.w - 30, bb.y + bb.h - 12, { button: 'right' }); await sleep(200);
    await ev(() => [...document.querySelectorAll('.cardmenu .cmi')].find(x => x.textContent === 'Bring to front').click()); await sleep(200);
    return back && await ev(ids => S.cards[ids.B].z > S.cards[ids.A].z, ids); });
  await check('Touch: one tap on a card’s text selects it, a double tap types there; dragging the card still moves it', async () => {
    await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await ev(() => { document.activeElement.blur(); select(null); });
    // Turning on touch makes Chrome reload the page, so wait for the app to start and the card to be drawn again
    // (a fixed 300 ms was a race: start-up can take seconds on a busy machine).
    await p.setViewport({ width: 1280, height: 820, hasTouch: true });
    await p.waitForFunction(id => typeof started !== 'undefined' && started && !!document.querySelector(`.card[data-id="${id}"] textarea:not(.nhead):not(.nsub)`), { timeout: 60000 }, ids.A); await sleep(300);
    const t = await ev(id => { const f = document.querySelector(`.card[data-id="${id}"] textarea:not(.nhead):not(.nsub)`); const r = f.getBoundingClientRect(); return { x: r.x + 60, y: r.y + 20 }; }, ids.A); // a part the other card doesn't cover
    await p.touchscreen.tap(t.x, t.y); await sleep(600); const one = await typingIn(ids.A);
    await p.touchscreen.tap(t.x, t.y); await p.touchscreen.tap(t.x, t.y); await sleep(400);
    const typed = !one && await typingIn(ids.A);
    await ev(() => { document.activeElement.blur(); });
    const x0 = await ev(id => S.cards[id].x, ids.A);
    await p.touchscreen.touchStart(t.x, t.y); await p.touchscreen.touchMove(t.x + 40, t.y + 10); await p.touchscreen.touchMove(t.x + 80, t.y + 20); await p.touchscreen.touchEnd(); await sleep(400);
    const moved = await ev((id, x0) => S.cards[id].x > x0 + 30, ids.A, x0);
    if (!typed || !moved) throw new Error(JSON.stringify({ typed, moved })); return true; });

  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
