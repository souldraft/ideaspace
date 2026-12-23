// #39 #41 (#24): the Add menu, design C. Pinned chips under the search, a pin on every row, number keys, arrows through
// chips and rows, one tidy scroll list, always inside the window; the same from a card, inside a frame, and on a phone.
// Usage: node test/add-menu.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
const SHOTS = process.env.SHOTS; // a folder for pictures, if wanted
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { ['ideaspace.checkUpdates'].forEach(k => localStorage.setItem(k, '0')); ['ideaspace.seenStart', 'ideaspace.tourDone', 'saveme.seenHowTo'].forEach(k => localStorage.setItem(k, '1')); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  const ready = async () => { await p.waitForFunction(() => typeof started !== 'undefined' && started && S && S.cards, { timeout: 60000 }); await sleep(700); };
  await ready();
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } await p.evaluate(() => document.querySelectorAll('.pop, .modal-bg').forEach(x => x.remove())).catch(() => {}); await sleep(200); };
  const ev = (f, ...a) => p.evaluate(f, ...a), must = (ok, info) => { if (!ok) throw new Error(JSON.stringify(info)); return true; };
  const shot = async n => { if (SHOTS) await p.screenshot({ path: SHOTS + '/' + n }); };
  await ev(() => { const s = document.querySelector('#startScreen'); s && s.remove(); const bd = makeCard('board', cur, { title: 'Test board' }); save(); openBoard(bd.id); }); await sleep(500);
  const spot = { x: 620, y: 330 };
  const openAt = async (x = spot.x, y = spot.y) => { await p.mouse.click(x, y, { button: 'right' }); await sleep(350); };
  const chips = () => ev(() => [...document.querySelectorAll('.pop:not(.closing) .fmchip[data-chip]')].map(x => x.dataset.chip).join(','));
  const count = () => ev(() => children(cur).length), focused = () => ev(() => { const a = document.activeElement; return a.dataset.chip ? 'chip:' + a.dataset.chip : a.dataset.kind ? 'row:' + a.dataset.kind : a.classList.contains('fmpin') ? 'pin:' + a.closest('.fmrow').dataset.row : a.classList.contains('fmsearch') ? 'search' : a.classList.contains('fmadd') ? 'add' : a.tagName; });
  const fresh = v => ev(x => { addPinsNow = null; if (x == null) localStorage.removeItem('ideaspace.addPins'); else localStorage.setItem('ideaspace.addPins', x); }, v);
  const openMenu = () => ev(() => !!document.querySelector('.pop:not(.closing) .addmenu'));

  await check('Right-click: the menu opens at the pointer with Note, Link and To-do pinned, then “+ Pin”; the search has focus', async () => {
    await openAt(); await shot('add-menu.png');
    const r = await ev(() => { const q = document.querySelector('.pop').getBoundingClientRect(); return { x: q.left, y: q.top, add: getComputedStyle(document.querySelector('.fmadd')).borderTopStyle, words: [...document.querySelectorAll('.fmchip')].map(x => x.querySelector('span').textContent).join(',') }; });
    return must(await chips() === 'note,link,todo' && r.words === 'Note,Link,To-do,Pin' && r.add === 'dashed' && Math.abs(r.x - spot.x) <= 10 && Math.abs(r.y - spot.y) <= 12 && await focused() === 'search', { r, c: await chips(), f: await focused() }); });
  await check('A chip adds its item at once, at that spot, once', async () => {
    const n = await count(); await openAt(); await p.click('.fmchip[data-chip=todo]'); await sleep(350);
    const r = await ev(() => { const c = S.cards[selected]; return { type: c && c.type }; });
    return must(r.type === 'todo' && await count() === n + 1 && !(await openMenu()), { r }); });
  await check('Every row has a real pin button beside it: hidden until hover or focus, always seen once pinned', async () => {
    await openAt(); await p.mouse.move(20, 500); await sleep(350);
    const look = () => ev(() => Object.fromEntries([...document.querySelectorAll('.fmrow')].map(r => { const q = r.querySelector('.fmpin'); return [r.dataset.row, [q.tagName, q.getAttribute('aria-label'), q.getAttribute('aria-pressed'), +getComputedStyle(q).opacity, !!q.closest('.fmi')].join('|')]; })));
    const a = await look(); await p.hover('.fmi[data-kind=image]'); await sleep(350); const h1 = await look();
    await p.mouse.move(20, 500); await ev(() => document.querySelector('.fmi[data-kind=video]').focus()); await sleep(350); const f1 = await look();
    return must(Object.keys(a).length === 7 && a.note === 'BUTTON|Pin Note|true|1|false' && a.image === 'BUTTON|Pin Image|false|0|false' && h1.image.includes('|1|false') && f1.video.includes('|1|false') && f1.image.includes('|0|false'), { a, h: h1.image, f: f1.video }); });
  await check('Pinning and unpinning never close the menu or add a card; the choice is still there after a reload', async () => {
    const n = await count(); await openAt(); await p.hover('.fmrow[data-row=image]'); await p.click('.fmrow[data-row=image] .fmpin'); const one = await chips();
    await p.click('.fmrow[data-row=link] .fmpin'); const two = await chips(), open = await openMenu(), n2 = await count();
    await p.reload({ waitUntil: 'load' }); await ready(); await openAt(); const three = await chips(); await fresh(null);
    return must(one === 'note,link,todo,image' && two === 'note,todo,image' && three === two && open && n === n2, { one, two, three, open, n, n2 }); });
  await check('Pinning keeps the row under the pointer when the chips take another line, and the menu inside the window', async () => {
    await openAt(620, 420); await ev(() => { document.querySelector('.fmlist').scrollTop = 60; }); const top = k => ev(x => document.querySelector(`.fmrow[data-row=${x}]`).getBoundingClientRect().top, k);
    const h0 = await ev(() => document.querySelector('.fmchips').offsetHeight), y0 = await top('video'); for (const k of ['image', 'video']) await ev(x => document.querySelector(`.fmrow[data-row=${x}] .fmpin`).click(), k); const y1 = await top('video');
    const r = await ev(() => { const q = document.querySelector('.pop').getBoundingClientRect(); return { h: document.querySelector('.fmchips').offsetHeight, in: q.top >= 0 && q.bottom <= innerHeight }; }); await fresh(null);
    return must(r.h > h0 && Math.abs(y1 - y0) <= 2 && r.in, { h0, y0, y1, r }); });
  await check('“+ Pin” starts pinning: it says how, and every pin shows; again puts it away', async () => {
    await openAt(); await p.click('.fmadd'); await p.mouse.move(20, 500); await sleep(350);
    const s = () => ev(() => ({ hint: document.querySelector('.fmhint').offsetHeight > 0 && document.querySelector('.fmhint').textContent, on: document.querySelector('.fmadd').getAttribute('aria-pressed'), all: [...document.querySelectorAll('.fmpin')].every(x => +getComputedStyle(x).opacity === 1) }));
    const a = await s(); await shot('add-menu-pinning.png'); await p.click('.fmadd'); await p.mouse.move(20, 500); await sleep(350); const z = await s();
    return must(/pin beside an item/.test(a.hint) && a.on === 'true' && a.all && !z.hint && z.on === 'false' && !z.all && await openMenu(), { a, z }); });
  await check('Missing, damaged or unknown saved pins do no harm; an empty list stays empty', async () => {
    const out = []; for (const v of [null, '{oops', '"note"', '{"a":1}', 'null', '["note","rocket",7,null,{"x":1},"note","__proto__"]', '[]']) { await fresh(v); await openAt(); out.push(await chips()); await p.keyboard.press('Escape'); await sleep(200); } await fresh(null);
    const d = 'note,link,todo'; return must(JSON.stringify(out) === JSON.stringify([d, d, d, d, d, 'note', '']), out); });
  await check('No storage: pins still work until the page closes', async () => {
    await fresh(null); await ev(() => { window.__set = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new Error('full'); }; }); await openAt(); await ev(() => document.querySelector('.fmrow[data-row=board] .fmpin').click()); await p.keyboard.press('Escape'); await sleep(200); await openAt(); const c = await chips();
    await ev(() => { Storage.prototype.setItem = window.__set; }); await fresh(null); return must(c === 'note,link,todo,board', c); });
  await check('Number keys add a chip only while the search is empty; letters and numbers still type in the search', async () => {
    const n = await count(); await openAt(); const keys = await ev(() => [...document.querySelectorAll('.fmchip kbd')].map(x => x.textContent).join('') + '|' + document.querySelector('.fmi[data-kind=todo] kbd').textContent);
    await p.keyboard.type('n1p'); const v = await ev(() => document.querySelector('.fmsearch').value), same = await count() === n;
    for (let i = 0; i < 3; i++) await p.keyboard.press('Backspace'); await p.keyboard.press('3'); await sleep(350);
    const t = await ev(() => S.cards[selected] && S.cards[selected].type); return must(keys === '123|3' && v === 'n1p' && same && t === 'todo' && await count() === n + 1, { keys, v, same, t }); });
  await check('Search puts matching names first: “link” is Link, not Paste, which only mentions a link', async () => {
    await openAt(); await p.keyboard.type('link'); const r = await ev(() => [...document.querySelectorAll('.fmi')].map(x => x.dataset.kind).join(',')); return must(r === 'link,paste,video', r); });
  await check('Arrows go through search, chips and rows; Enter on a row adds it; other letters go back to the search', async () => {
    const id = await ev(() => { const c = Object.values(S.cards).find(x => x.board === cur && x.type === 'todo'); select(c.id); return c.id; });
    await ev(i => openAddMenu(i, document.querySelector(`.card[data-id="${i}"] .cnh.r`)), id); await sleep(300); const seen = [await focused()];
    for (const k of ['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowRight', 'ArrowLeft']) { await p.keyboard.press(k); seen.push(await focused()); }
    await p.keyboard.press('v'); const typed = await focused() + ':' + await ev(() => document.querySelector('.fmsearch').value); await p.keyboard.press('Backspace');
    const n = await count(); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await sleep(400);
    const r = await ev(i => ({ type: S.cards[selected] && S.cards[selected].type, joined: Object.values(S.conns).some(k => k.from === i && k.to === selected) }), id);
    return must(seen.join(' ') === 'search row:paste chip:note chip:link chip:todo chip:link search row:paste row:note pin:note row:note' && typed === 'search:v' && r.type === 'note' && r.joined && await count() === n + 1, { seen, typed, r }); });
  await check('P pins the focused row, and unpins a focused chip, without touching the board', async () => {
    const n = await count(); await openAt(); for (let i = 0; i < 4; i++) await p.keyboard.press('ArrowDown'); const on = await focused(); await p.keyboard.press('p'); const a = await chips(), said = await ev(() => document.querySelector('.fmsay').textContent), still = await focused();
    await ev(() => document.querySelector('.fmchip[data-chip=link]').focus()); await p.keyboard.press('p'); const z = await chips(), f = await focused(); await p.keyboard.press('Delete'); await sleep(200); await fresh(null);
    return must(on === 'row:image' && still === on && a === 'note,link,todo,image' && said === 'Image pinned' && z === 'note,todo,image' && f === 'chip:todo' && await count() === n && !(await ev(() => document.body.classList.contains('penmode'))), { on, a, said, z, f }); });
  await check('Esc closes it and focus goes back to where it was', async () => {
    await ev(() => document.querySelector('#howBtn, #moreBtn, header button').focus()); const id = await ev(() => { const b2 = [...document.querySelectorAll('header button')].find(x => x.offsetWidth); b2.focus(); b2.dataset.t = 'back'; return document.activeElement === b2; });
    await ev(() => openAddMenu({ x: 300, y: 300 }, { clientX: 500, clientY: 300 })); await sleep(250); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Escape'); await sleep(250);
    return must(id && !(await openMenu()) && await ev(() => document.activeElement.dataset.t === 'back'), await focused()); });
  await check('Heading, pinned from a note, is a chip there and not where a card has no heading; the pin is kept', async () => {
    const [note, frame] = await ev(() => { const n = makeCard('note', cur, { x: 200, y: 900, text: 'One' }), f = makeCard('frame', cur, { x: 700, y: 900, w: 640, h: 380, title: 'Slide' }); save(); render(); return [n.id, f.id]; });
    const from = async id => { await ev(i => { document.querySelectorAll('.pop').forEach(x => x.remove()); openAddMenu(i, document.querySelector(`.card[data-id="${i}"]`)); }, id); await sleep(300); };
    await from(note); await ev(() => document.querySelector('.fmrow[data-row=heading] .fmpin').click()); const a = await chips(); await from(frame); const z = await chips();
    await ev(() => document.querySelector('.fmrow[data-row=video] .fmpin').click()); const rows = await ev(() => document.querySelectorAll('.fmrow').length);
    await from(note); const again = await chips(); await from(frame); await ev(() => document.querySelector('.fmchip[data-chip=note]').click()); await sleep(300);
    const inside = await ev(f => { const c = S.cards[selected], q = S.cards[f]; return c.type === 'note' && c.x > q.x && c.y > q.y && c.x < q.x + q.w && c.y < q.y + q.h; }, frame); await fresh(null);
    return must(a === 'note,link,todo,heading' && z === 'note,link,todo' && rows === 7 && again === 'note,link,todo,heading,video' && inside, { a, z, rows, again, inside }); });
  await check('Opened near every edge, and in a low window, the menu is whole: only the list scrolls, nothing is cut off', async () => {
    const bad = [];
    const look = tag => ev(t => { const pop = document.querySelector('.pop:not(.closing)'); if (!pop) return t + ': no menu'; const q = pop.getBoundingClientRect(), l = pop.querySelector('.fmlist'), cs = getComputedStyle(l), last = [...l.children].pop(); l.scrollTop = 1e5; const lr = l.getBoundingClientRect(), e = last.getBoundingClientRect();
      const ok = q.left >= 0 && q.top >= 0 && q.right <= innerWidth && q.bottom <= innerHeight && pop.scrollHeight <= pop.clientHeight + 1 && l.scrollWidth <= l.clientWidth && l.scrollHeight > l.clientHeight && e.bottom <= lr.bottom + 1 && lr.bottom <= q.bottom && cs.scrollbarWidth === 'thin';
      return ok ? '' : t + JSON.stringify({ q: [q.left, q.top, q.right, q.bottom], sc: [pop.scrollHeight, pop.clientHeight], l: [l.scrollWidth, l.clientWidth, l.scrollHeight, l.clientHeight], e: e.bottom, b: lr.bottom, w: cs.scrollbarWidth }); }, tag);
    for (const [w, ht] of [[1300, 860], [1000, 460]]) { await p.setViewport({ width: w, height: ht }); await sleep(400);
      for (const [x, y] of [[300, 200], [w - 30, 200], [300, ht - 60], [w - 30, ht - 60], [w / 2, ht / 2]]) { await ev(at => { document.querySelectorAll('.pop').forEach(q => q.remove()); openAddMenu({ x: 100, y: 100 }, { clientX: at[0], clientY: at[1] }); }, [x, y]); await sleep(300); const r = await look(`${w}x${ht} at ${x},${y}`); if (r) bad.push(r); } }
    await p.setViewport({ width: 900, height: 420 }); await sleep(400); const z = await look('after making the window smaller'); if (z) bad.push(z); await p.setViewport({ width: 1300, height: 860 }); await sleep(400);
    return must(!bad.length, bad); });
  await check('Dark and light: words, chips and pins are easy to read (4.5:1 for words, 3:1 for the pin)', async () => {
    const out = [];
    for (const dark of [true, false]) { await ev(d => toggleTheme(d), dark); await sleep(500); await openAt(); await p.click('.fmadd'); await sleep(350); await shot(dark ? 'add-menu-dark.png' : 'add-menu-light.png');
      out.push(...await ev(t => { const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), px = (...cs) => { cv.clearRect(0, 0, 1, 1); for (const c of cs) { cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); } return [...cv.getImageData(0, 0, 1, 1).data]; }, lum = q => { const f = x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }; return .2126 * f(q[0]) + .7152 * f(q[1]) + .0722 * f(q[2]); };
        const base = getComputedStyle(document.querySelector('.pop')).backgroundColor, res = [];
        for (const [sel, need] of [['.fmh p', 4.5], ['.fmchip[data-chip] span', 4.5], ['.fmchip kbd', 4.5], ['.fmadd span', 4.5], ['.fmhint', 4.5], ['.fmg', 4.5], ['.fmt b', 4.5], ['.fmt span', 4.5], ['.fmi kbd', 4.5], ['.fmpin[aria-pressed=false]', 3], ['.fmpin[aria-pressed=true]', 3]]) {
          const e = document.querySelector('.addmenu ' + sel), bgs = []; for (let x = e; x && !x.classList.contains('pop'); x = x.parentElement) bgs.unshift(getComputedStyle(x).backgroundColor);
          const bg = px(base, ...bgs), a = lum(px(base, ...bgs, getComputedStyle(e).color)), z = lum(bg), r = (Math.max(a, z) + .05) / (Math.min(a, z) + .05); if (r < need) res.push(`${t} ${sel} ${r.toFixed(2)}`); }
        return res; }, dark ? 'dark' : 'light')); await p.keyboard.press('Escape'); await sleep(250); }
    return must(!out.length, out); });
  await check('Phone: a bottom sheet with every pin shown, 44 px targets, no keyboard hints, no sideways scroll; pinning by tap works', async () => {
    await p.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }); await p.reload({ waitUntil: 'load' }); await ready(); await fresh(null);
    await ev(() => openAddMenu({ x: 100, y: 100 }, { clientX: 150, clientY: 400 })); await sleep(600); await shot('add-menu-phone.png');
    const r = await ev(() => { const pop = document.querySelector('.pop'), q = pop.getBoundingClientRect(), small = [...pop.querySelectorAll('button')].filter(x => { const z = x.getBoundingClientRect(); return z.width < 44 || z.height < 44; }).map(x => x.className), pin = k => document.querySelector(`.fmrow[data-row=${k}] .fmpin`), l = pop.querySelector('.fmlist'); l.scrollTop = 1e5;
      return { sheet: pop.classList.contains('sheetpop'), in: q.left >= 0 && q.right <= innerWidth && Math.abs(q.bottom - innerHeight) <= 1, small, seen: [...pop.querySelectorAll('.fmpin')].every(x => +getComputedStyle(x).opacity === 1), lighter: getComputedStyle(pin('image')).color !== getComputedStyle(pin('note')).color, icon: pin('image').firstChild.getBoundingClientRect().width, kbd: [...pop.querySelectorAll('kbd')].some(x => x.offsetWidth), side: document.scrollingElement.scrollWidth <= innerWidth && l.scrollWidth <= l.clientWidth, one: pop.scrollHeight <= pop.clientHeight + 1, last: [...l.children].pop().getBoundingClientRect().bottom <= innerHeight, typing: document.activeElement.tagName === 'INPUT' }; });
    await ev(() => { document.querySelector('.fmlist').scrollTop = 0; }); await p.tap('.fmrow[data-row=image] .fmpin'); await sleep(200); const c = await chips(), open = await openMenu(); await shot('add-menu-phone-pinned.png'); await fresh(null);
    return must(r.sheet && r.in && !r.small.length && r.seen && r.lighter && r.icon === 14 && !r.kbd && r.side && r.one && r.last && !r.typing && c === 'note,link,todo,image' && open, { r, c, open }); });

  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
