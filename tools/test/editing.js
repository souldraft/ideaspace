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
  await p.setViewport({ width: 1280, height: 820 }); await p.goto(APP, { waitUntil: 'load' }); await sleep(1500);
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

  await check('One click on a card selects it: no typing, no text bar', async () => {
    await p.mouse.click(ptA.x, ptA.y); await sleep(250);
    const r = await ev(id => ({ sel: selected === id, textBar: [...document.querySelectorAll(`.card[data-id="${id}"] .ctb .tb-text`)].some(x => x.offsetParent) }), ids.A);
    return r.sel && !r.textBar && !(await typingIn(ids.A)); });
  await check('The card you press on comes to the top, and stays there', async () => ev(ids => S.cards[ids.A].z > S.cards[ids.B].z && +document.querySelector(`.card[data-id="${ids.A}"]`).style.zIndex > +document.querySelector(`.card[data-id="${ids.B}"]`).style.zIndex, ids));
  await check('Coming to the top is not an undo step', async () => {
    await ev(id => { S.cards[id].color = 'pink'; save(); }, ids.B); await sleep(500);
    await p.mouse.click(ptA.x, ptA.y + 5); await sleep(300);
    await ev(() => undo()); await sleep(500);
    return ev(ids => S.cards[ids.B].color !== 'pink' && S.cards[ids.A].z > S.cards[ids.B].z, ids); });
  await check('Double-click starts typing and shows the text bar (Aa, Align, Colour, Done)', async () => {
    await p.mouse.click(ptA.x, ptA.y, { clickCount: 1 }); await sleep(80); await p.mouse.click(ptA.x, ptA.y, { clickCount: 2 }); await sleep(300);
    const bar = await ev(id => [...document.querySelectorAll(`.card[data-id="${id}"] .ctb > *`)].filter(x => x.offsetParent).map(x => x.getAttribute('aria-label') || x.textContent.trim()).join('|'), ids.A);
    if (!/Text size/.test(bar) || !/Align/.test(bar) || !/Style/.test(bar) || !/Done/.test(bar)) throw new Error(bar);
    return typingIn(ids.A); });
  await check('Typing in the lower card: all of its text and its bar are fully visible (nothing on top)', async () => {
    await p.keyboard.type(' more'); await sleep(300); await shot('editing-1-lower-card-typing.png');
    return ev(id => {
      const el = document.querySelector(`.card[data-id="${id}"]`), parts = [document.activeElement, el.querySelector('.ctb')];
      return parts.every(x => { const r = x.getBoundingClientRect(); return [[.1, .3], [.9, .3], [.1, .7], [.9, .7], [.5, .5]].map(([fx, fy]) => [r.left + r.width * fx, r.top + r.height * fy])
        .every(([x0, y0]) => { const hit = document.elementFromPoint(x0, y0); return hit && el.contains(hit); }); }) && document.activeElement.value.endsWith(' more') && el.contains(document.activeElement); }, ids.A); });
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
  await check('Clicking another card while typing stops typing and selects that card (without typing in it)', async () => {
    await ev(id => editCard(id), ids.A); await sleep(150);
    const bb = await box(ids.B); await p.mouse.click(bb.x + bb.w - 30, bb.y + bb.h - 12); await sleep(250);
    return ev(id => selected === id, ids.B) && !(await typingIn(ids.A)) && !(await typingIn(ids.B)); });
  await check('A brand-new empty card goes straight into typing', async () => {
    const id = await ev(() => { const before = new Set(Object.keys(S.cards)); addAtPoint({ x: 700, y: 400 }, 'note'); return Object.keys(S.cards).find(k => !before.has(k)); });
    await sleep(300); return id && typingIn(id); });
  await check('Right-click a card: a menu with Edit text, Bring to front, Send to back, Duplicate, Delete', async () => {
    await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
    const bb = await box(ids.B); await p.mouse.click(bb.x + bb.w - 30, bb.y + bb.h - 12, { button: 'right' }); await sleep(250);
    const items = await ev((x, y) => [...document.querySelectorAll('.cardmenu .cmi')].map(x => x.textContent).join('|') || ('hit: ' + document.elementFromPoint(x, y).className + ' / ' + (document.elementFromPoint(x, y).closest('.card') || {}).className), bb.x + bb.w - 30, bb.y + bb.h - 12);
    await shot('editing-2-card-menu.png');
    if (items !== 'Edit text|Bring to front|Send to back|Duplicate|Delete') throw new Error(items);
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
  await check('Touch: one tap selects, a double-tap starts typing', async () => {
    await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
    await p.setViewport({ width: 1280, height: 820, hasTouch: true }); await sleep(300);
    const aa = await box(ids.A), pt = { x: aa.x + 40, y: aa.y + 20 };
    await p.touchscreen.tap(pt.x, pt.y); await sleep(500);
    const one = await ev(id => selected === id, ids.A) && !(await typingIn(ids.A));
    await p.touchscreen.tap(pt.x, pt.y); await sleep(60); await p.touchscreen.tap(pt.x, pt.y); await sleep(300);
    return one && typingIn(ids.A); });

  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
