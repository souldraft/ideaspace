// #132: Fit (and Zoom to selection) centre a board whose cards sit in the top left corner, without moving a card.
// #133: a note's small "Note" tag never lies over its first line. Usage: node test/fit-and-tag.js [appUrl] [shotDir]
const path = require('path'), fs = require('fs'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3]; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { for (const k of ['saveme.seenHowTo', 'ideaspace.seenStart', 'ideaspace.tourDone']) localStorage.setItem(k, '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof started !== 'undefined' && started && S && S.cards, { timeout: 60000 }); await p.evaluate(() => document.fonts.ready); await sleep(900);
  const ev = (f, ...a) => p.evaluate(f, ...a), must = (ok, x) => { if (!ok) throw new Error(JSON.stringify(x)); return true; };
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const shot = async n => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n) }); } };
  const board = async cards => { const r = await ev(async cards => { const bd = makeCard('board', firstSpace(), { title: 'Fit', x: 60, y: 60 }), out = [bd.id, ...cards.map(c => makeCard('note', bd.id, c).id)]; await saveNow(); openBoard(bd.id); return out; }, cards); await sleep(700); return r; };
  const settle = () => p.waitForFunction(() => !camGlide && !wheelZ, { timeout: 8000 }).then(() => sleep(120));
  /** Where all cards are on the screen, against the middle of the work area. */
  const place = () => ev(() => { const rs = [...canvas().querySelectorAll('.card')].map(e => e.getBoundingClientRect()), w = $('#wrap'), v = w.getBoundingClientRect(), l = Math.min(...rs.map(r => r.left)), r = Math.max(...rs.map(r => r.right)), t = Math.min(...rs.map(r => r.top)), b = Math.max(...rs.map(r => r.bottom));
    return { dx: Math.round((l + r) / 2 - (v.left + w.clientWidth / 2)), dy: Math.round((t + b) / 2 - (v.top + w.clientHeight / 2)), l: Math.round(l), t: Math.round(t), z: zoom }; });
  const saved = () => ev(() => JSON.stringify(children(cur).map(c => [c.id, c.x, c.y, c.w])));
  const centred = q => must(Math.abs(q.dx) <= 6 && Math.abs(q.dy + 20) <= 14, q); // 20: Fit keeps a little more room below, for the bars

  const ids = await board([{ x: 0, y: 0, w: 220, text: 'One' }, { x: 260, y: 90, w: 220, text: 'Two' }]);
  await check('Fit centres two cards in the top left corner; no card is moved', async () => { const a = await saved(); await p.click('#zoomFit'); await settle(); await shot('fit-corner.png'); centred(await place()); return must(a === await saved(), 'moved'); });
  await check('That room looks like the board (the same texture runs on, in line with its corner) and is the board (a click there reaches it)', async () => ev(() => { const cv = canvas(), a = getComputedStyle(cv), s = getComputedStyle(cv, '::before'), r = cv.getBoundingClientRect(), v = $('#wrap').getBoundingClientRect();
    const o = { img: s.backgroundImage === a.backgroundImage && s.backgroundImage !== 'none', size: s.backgroundSize === a.backgroundSize, origin: s.backgroundOrigin, left: parseFloat(s.borderLeftWidth) * zoom - (r.left - v.left), top: parseFloat(s.borderTopWidth) * zoom - (r.top - v.top), at: s.left === '-' + s.borderLeftWidth && s.top === '-' + s.borderTopWidth, hit: document.elementFromPoint(v.left + 60, v.top + 260) === cv };
    if (!(o.img && o.size && o.origin === 'padding-box' && o.left >= 0 && o.top >= 0 && o.at && o.hit)) throw new Error(JSON.stringify(o)); return true; }));
  await check('It glides there and ends without a jump', async () => { await ev(() => { camPad(); setZoom(1); $('#wrap').scrollTo(0, 0); }); await p.click('#zoomFit');
    const xs = await ev(async () => { const out = [], el = canvas().querySelector('.card'); for (let i = 0; i < 60; i++) { out.push(Math.round(el.getBoundingClientRect().left)); await new Promise(requestAnimationFrame); } return out; });
    const end = xs[xs.length - 1], last = xs.filter(x => x !== end).pop(); return must(xs.every((x, i) => !i || x >= xs[i - 1] - 2) && Math.abs(end - last) < 30, xs); });
  await check('Stopped half way (a press on the board), the view stays where it was', async () => { await ev(() => { camPad(); setZoom(1); $('#wrap').scrollTo(0, 0); }); await sleep(100);
    const r = await ev(async () => { zoomFit(); await new Promise(r => setTimeout(r, 200)); const el = canvas().querySelector('.card'), a = el.getBoundingClientRect(); camGlide.stop(true); const b = el.getBoundingClientRect(); return [a.left, a.top, b.left, b.top]; });
    return must(Math.abs(r[0] - r[2]) < 4 && Math.abs(r[1] - r[3]) < 4 && r[0] > 90, r); });
  await check('Zooming with the wheel keeps the point under the pointer, in that room too', async () => { await ev(() => zoomFit()); await settle();
    const q = await ev(() => { const r = canvas().querySelector('.card').getBoundingClientRect(); return { x: r.left + 30, y: r.top + 20 }; }); await p.mouse.move(q.x, q.y);
    const at = () => ev(q => { const r = canvas().getBoundingClientRect(); return [(q.x - r.left) / zoom, (q.y - r.top) / zoom]; }, q), a = await at();
    await p.keyboard.down('Control'); await p.mouse.wheel({ deltaY: -150 }); await p.keyboard.up('Control'); await sleep(700); await settle(); const c = await at(); return must(Math.abs(a[0] - c[0]) < 3 && Math.abs(a[1] - c[1]) < 3, { a, c }); });
  await check('A right-click in that room opens the Add menu, and what you add lands on the board, in view', async () => { await ev(() => zoomFit()); await settle(); const v = await ev(() => { const r = $('#wrap').getBoundingClientRect(); return { x: r.left + 60, y: r.top + 220 }; });
    await p.mouse.click(v.x, v.y, { button: 'right' }); await sleep(300); await p.keyboard.press('1'); await sleep(800); await settle();
    const n = await ev(() => { const c = S.cards[selected], e = canvas().querySelector(`.card[data-id="${selected}"]`), r = e.getBoundingClientRect(), v = $('#wrap').getBoundingClientRect(); return { x: c.x, y: c.y, seen: r.left >= v.left && r.top >= v.top && r.right <= v.right }; });
    await ev(() => { const id = selected; purge([id]); save(); render(); }); return must(n.x >= 0 && n.y >= 0 && n.seen, n); });
  await check('A card dragged there follows the pointer exactly', async () => { await ev(() => { select(null); zoomFit(); }); await settle(); const q = await ev(id => { const r = canvas().querySelector(`.card[data-id="${id}"]`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + 6, l: r.left, t: r.top }; }, ids[2]);
    await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.mouse.move(q.x + 40, q.y + 60, { steps: 6 }); await p.mouse.move(q.x + 90, q.y + 120, { steps: 6 }); await sleep(150);
    const r = await ev(id => { const r = canvas().querySelector(`.card[data-id="${id}"]`).getBoundingClientRect(); return [r.left, r.top]; }, ids[2]); await p.mouse.up(); await sleep(300); return must(Math.abs(r[0] - q.l - 90) < 14 && Math.abs(r[1] - q.t - 120) < 14, { r, q }); }); // 14: it may snap
  await check('The minimap: a click there still brings that place to the middle', async () => { await ev(() => zoomFit()); await settle(); await sleep(300);
    const r = await ev(async () => { const m = $('#minimap'), t = m._t, r = m.getBoundingClientRect(), v = camXY(), w = $('#wrap'), want = [v.x / zoom + w.clientWidth / zoom / 2, v.y / zoom + w.clientHeight / zoom / 2]; return { x: r.left + t.ox + (want[0] - t.ux) * t.k, y: r.top + t.oy + (want[1] - t.uy) * t.k }; });
    const a = await place(); await p.mouse.click(r.x, r.y); await sleep(700); await settle(); const c = await place(); return must(Math.abs(a.l - c.l) < 14 && Math.abs(a.t - c.t) < 14, { a, c }); });
  await check('Another board starts in its own corner; Back brings the centred view back', async () => { const inner = await ev(async id => { const c = makeCard('board', id, { title: 'Inner', x: 40, y: 260 }); await saveNow(); render(); return c.id; }, ids[0]); await ev(() => zoomFit()); await settle(); const a = await place();
    await ev(id => openBoard(id), inner); await sleep(900); const m = await ev(() => { const c = canvas().getBoundingClientRect(), w = $('#wrap').getBoundingClientRect(); return [c.left - w.left, c.top - w.top]; }); await ev(id => openBoard(id), ids[0]); await sleep(900); const c = await place();
    return must(Math.abs(m[0]) < 2 && Math.abs(m[1]) < 2 && Math.abs(a.l - c.l) < 3 && Math.abs(a.t - c.t) < 3, { m, a, c }); });
  await check('Zoom to selection centres a card in the corner', async () => { await ev(id => { select(id); }, ids[1]); await ev(() => zoomSelection()); await settle(); const r = await ev(id => { const r = canvas().querySelector(`.card[data-id="${id}"]`).getBoundingClientRect(), v = $('#wrap').getBoundingClientRect(); return { mid: (r.left + r.right) / 2 - (v.left + v.right) / 2, t: r.top - v.top }; }, ids[1]); return must(Math.abs(r.mid) < 70 && r.t > 60, r); });
  await check('A big board gets no extra room it does not need', async () => { await board([{ x: 900, y: 700, w: 220, text: 'A' }, { x: 2600, y: 1700, w: 220, text: 'B' }]); await p.click('#zoomFit'); await settle(); centred(await place()); return must(await ev(() => !$('#sizer').style.marginLeft && !$('#sizer').style.marginTop), 'room'); });

  /* #133 */
  const lines = ['A fact, and where it comes from', 'Short', 'A much longer first line that has to go on to a second one', 'WWWW MMMM WWWW MM', 'iiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiii', '**Bold words** in a list of things', '# Big first line here', 'Exactly at the edge okay'];
  const notes = lines.flatMap((text, i) => [200, 260, 340].map((w, j) => ({ x: 60 + j * 380, y: 60 + i * 130, w, text }))).concat([{ x: 1240, y: 60, w: 240, text: 'Centred words here', align: 'center' }, { x: 1240, y: 190, w: 240, text: 'Right', align: 'right' }, { x: 1240, y: 320, w: 300, text: 'Larger letters', tsize: 22 }, { x: 1240, y: 450, w: 240, title: 'A heading', text: 'A long line of text under the heading' }]);
  await board(notes);
  /** Every note whose tag is showing while its first line reaches it, measured on the page with the real letters. */
  const over = () => ev(() => [...canvas().querySelectorAll('.card.note')].map(el => { const cs = getComputedStyle(el, '::after'), t = [...el.querySelectorAll('textarea')].find(x => !x.matches('.nhead,.nsub')), md = el.querySelector('.md'), c = S.cards[el.dataset.id], shown = parseFloat(cs.width) > 1 && +cs.opacity > 0; let end;
    const line = c.text.split('\n')[0]; if (md && getComputedStyle(md).display !== 'none') { const g = document.createRange(); g.selectNodeContents(md); const rs = [...g.getClientRects()], top = Math.min(...rs.map(r => r.top)); end = Math.max(...rs.filter(r => r.top < top + 8 && r.width < el.getBoundingClientRect().width / zoom * zoom - 34 * zoom).map(r => r.right)); end = (end - el.getBoundingClientRect().left) / zoom; }
    else { const s = getComputedStyle(t), g = document.createElement('canvas').getContext('2d'); g.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; const room = t.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight), full = g.measureText(line).width, w = Math.min(room, full); end = c.align === 'right' ? el.offsetWidth - parseFloat(s.paddingRight) : c.align === 'center' ? (el.offsetWidth + w) / 2 : parseFloat(s.paddingLeft) + w; }
    return { text: line, w: el.offsetWidth, end: Math.round(end), tag: Math.round(el.offsetWidth - 14 - parseFloat(cs.width)), shown, head: !!c.title }; }));
  await check('The tag is never over a first line, at any width, size or alignment', async () => { await shot('tags.png'); const r = await over(), bad = r.filter(x => x.shown && !x.head && x.end > x.tag - 2); return must(r.length === notes.length && !bad.length, bad); });
  await check('Short notes and notes with a heading keep their tag', async () => { const r = await over(); return must(r.filter(x => x.text === 'Short').every(x => x.shown) && r.filter(x => x.head).every(x => x.shown), r.filter(x => x.text === 'Short' || x.head)); });
  await check('It goes and comes back while you type and while the note changes width', async () => { const r = await ev(async () => { const el = [...canvas().querySelectorAll('.card.note')].find(e => S.cards[e.dataset.id].text === 'Short'), t = [...el.querySelectorAll('textarea')].find(x => !x.matches('.nhead,.nsub')), w = () => parseFloat(getComputedStyle(el, '::after').width) > 1, out = [w()];
    const type = v => { t.value = v; t.dispatchEvent(new Event('input', { bubbles: true })); out.push(w()); }; type('A line that is far too long to leave any room'); el.style.width = '620px'; out.push(w()); el.style.width = '200px'; out.push(w()); type('Short'); return out; }); return must(JSON.stringify(r) === '[true,false,true,false,true]', r); });

  await b.close(); let bad = 0; for (const [ok, n, e] of results) { if (!ok) bad++; console.log((ok ? 'PASS' : 'FAIL') + '  ' + n + (e ? '  →  ' + e : '')); }
  console.log(`\n${results.length - bad} passed, ${bad} failed.`); process.exit(bad ? 1 : 0);
})();
