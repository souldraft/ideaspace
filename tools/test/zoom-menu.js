// #52: the zoom percentage opens a menu; Z then E, S, R or 1 zooms, with a small hint; zoom and pan are never sent in a
// live session. Usage: node test/zoom-menu.js [appUrl] [shotDir]
const path = require('path'), { spawn } = require('child_process'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3], PORT = 8797; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
const until = async (fn, ms = 8000) => { const t = Date.now(); for (;;) { const v = await fn(); if (v || Date.now() - t > ms) return v; await sleep(100); } };
(async () => {
  const relay = spawn(process.execPath, [path.join(__dirname, '../../relay/local.mjs'), String(PORT)], { stdio: 'ignore' }); // for the live session; on this computer only
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const errors = [];
  const ready = async p => { await p.waitForFunction(() => typeof started !== 'undefined' && started && S && S.cards, { timeout: 60000 }); await sleep(900); };
  const open = async url => {
    const p = await (await b.createBrowserContext()).newPage(); p.on('pageerror', e => errors.push(e.message));
    await p.evaluateOnNewDocument(relayUrl => { for (const k of ['saveme.seenHowTo', 'ideaspace.seenStart', 'ideaspace.tourDone']) localStorage.setItem(k, '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); localStorage.setItem('ideaspace.relay', relayUrl); }, `ws://localhost:${PORT}/ws`);
    await p.setViewport({ width: 1300, height: 860 }); await p.goto(url, { waitUntil: 'load' }); await ready(p); return p; };
  const p = await open(APP), ev = (f, ...a) => p.evaluate(f, ...a), must = (ok, x) => { if (!ok) throw new Error(JSON.stringify(x)); return true; };
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const shot = async n => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n) }); };
  const ids = await ev(async () => { const bd = makeCard('board', firstSpace(), { title: 'Zoom', x: 60, y: 60 }), out = [bd.id]; for (let i = 0; i < 12; i++) out.push(makeCard('note', bd.id, { x: (i % 4) * 500 + 300, y: Math.floor(i / 4) * 420 + 200, w: 220, text: 'Idea ' + i }).id); await saveNow(); openBoard(bd.id); return out; }); await sleep(600);
  const st = () => ev(() => ({ z: zoom, x: $('#wrap').scrollLeft, y: $('#wrap').scrollTop, label: $('#zlabel').textContent, menu: !!document.querySelector('.pop:not(.closing) .zoommenu'), hint: !!document.querySelector('.zoomhint:not(.closing)'), n: children(cur).length, focus: document.activeElement.id, exp: ($('#zoomPct') || {}).ariaExpanded, draw: !$('#rightbar').hidden, sel: selected }));
  const fresh = async (z = 1) => { await ev(z => { document.querySelectorAll('.pop').forEach(x => x.remove()); document.activeElement.blur(); select(null); setMsel([]); setZoom(z); $('#wrap').scrollTo(0, 0); }, z); await sleep(1700); };
  const pct = () => p.click('#zlabel'), pick = async t => { await ev(t => [...document.querySelectorAll('.zoommenu button')].find(x => x.firstChild.textContent === t).click(), t); await sleep(800); };
  const keys = async (...ks) => { for (const k of ks) await p.keyboard.press(k); await sleep(700); };

  await check('The percentage is a button; it opens a menu with the levels, Fit, Zoom to selection, Show minimap and their keys', async () => {
    await fresh(); await pct(); await sleep(350); await shot('zm-menu.png');
    const m = await ev(() => ({ tag: $('#zlabel').closest('button') && $('#zlabel').closest('button').tagName, role: document.querySelector('.zoommenu').getAttribute('role'), rows: [...document.querySelectorAll('.zoommenu button')].map(x => [...x.children].map(c => c.textContent).join('|') + (x.ariaDisabled === 'true' ? ' off' : '')), tick: document.querySelector('.zoommenu [role=menuitemcheckbox]').ariaChecked, focus: document.activeElement.textContent, over: (() => { const a = document.querySelector('.zoommenu').getBoundingClientRect(), z = $('#zoompill').getBoundingClientRect(); return a.bottom > z.top || a.left < 0 || a.top < 0; })() })), s = await st();
    return must(m.tag === 'BUTTON' && m.role === 'menu' && m.rows.join() === '50%,100%|Z R,150%,200%,Fit everything|Z E,Zoom to selection|Z S off,Show minimap' && m.tick === 'true' && m.focus === '50%' && !m.over && s.exp === 'true' && s.z === 1, { m, s }); });
  await check('Each level works, 100% is one click away in the menu, and the label follows', async () => {
    const out = []; await ev(() => document.querySelectorAll('.pop').forEach(x => x.remove())); await sleep(250);
    for (const [t, z] of [['50%', .5], ['150%', 1.5], ['200%', 2], ['100%', 1]]) { await pct(); await sleep(300); await pick(t); const s = await st(); out.push(s.z === z && s.label === t && !s.menu && s.exp === 'false' && s.focus === 'zoomPct'); } return must(out.every(Boolean), out); });
  await check('It glides (reduced motion jumps)', async () => {
    await fresh(); await pct(); await sleep(300); const g = await ev(() => { [...document.querySelectorAll('.zoommenu button')].find(x => x.textContent === '50%').click(); return !!camGlide; }); await sleep(800);
    const r = await ev(() => { setMotionPref('reduce'); $('#zoomPct').click(); [...document.querySelectorAll('.zoommenu button')].find(x => x.textContent === '200%').click(); const r = { glide: !!camGlide, z: zoom }; setMotionPref('device'); return r; }); return must(g && !r.glide && r.z === 2, { g, r }); });
  await check('Double-clicking the percentage goes to 100% and leaves no menu open', async () => {
    await fresh(1.6); await p.click('#zlabel', { count: 2 }); await sleep(900); const s = await st(); return must(s.z === 1 && !s.menu && s.exp === 'false', s); });
  await check('A second click, a click outside and Esc close it; Esc gives the focus back and keeps the selection', async () => {
    await fresh(); await pct(); await sleep(500); const a = await st(); await pct(); await sleep(400); const c = await st(); await pct(); await sleep(400); await p.mouse.click(700, 120); await sleep(400); const d = await st();
    await ev(id => select(id), ids[1]); await pct(); await sleep(300); await p.keyboard.press('Escape'); await sleep(300); const e = await st(); return must(a.menu && !c.menu && !d.menu && d.exp === 'false' && !e.menu && e.focus === 'zoomPct' && e.sel === ids[1], { a, c, d, e }); });
  await check('The keyboard: Enter opens, arrows, Home and End move over what can be used, Enter picks, also with a card selected', async () => {
    await fresh(); await ev(() => $('#zoomPct').focus()); await p.keyboard.press('Enter'); await sleep(300); const f = () => ev(() => document.activeElement.firstChild.textContent), o = [await f()];
    for (const k of ['ArrowDown', 'End', 'ArrowUp', 'Home', 'ArrowUp', 'Home', 'ArrowDown', 'ArrowDown']) { await p.keyboard.press(k); o.push(await f()); } await p.keyboard.press('Enter'); await sleep(800); const s = await st();
    await ev(id => select(id), ids[1]); await p.keyboard.press('Enter'); await sleep(300); await p.keyboard.press('Enter'); await sleep(800); const t = await st(); await p.keyboard.press('Enter'); await sleep(300); await p.keyboard.press('Tab'); await sleep(300); const u = await st();
    return must(o.join() === '50%,100%,Show minimap,Fit everything,50%,Show minimap,50%,100%,150%' && s.z === 1.5 && s.n === 12 && t.z === .5 && t.n === 12 && !u.menu && u.n === 12 && u.focus === 'zoomIn', { o, s, t, u }); });
  await check('Fit everything is the same view as the Fit button; Show minimap switches it and its tick', async () => {
    await fresh(); await p.click('#zoomFit'); await sleep(800); const a = await st(); await fresh(); await pct(); await sleep(300); await pick('Fit everything'); const c = await st();
    await pct(); await sleep(300); await pick('Show minimap'); const off = await ev(() => $('#minimap').hidden); await pct(); await sleep(300); const tick = await ev(() => document.querySelector('.zoommenu [role=menuitemcheckbox]').ariaChecked); await pick('Show minimap'); const on = await ev(() => !$('#minimap').hidden);
    return must(a.z === c.z && Math.abs(a.x - c.x) < 2 && Math.abs(a.y - c.y) < 2 && c.z !== 1 && off && tick === 'false' && on, { a, c, off, tick, on }); });
  const shown = which => ev(which => { const rs = which.map(id => canvas().querySelector(`.card[data-id="${id}"]`).getBoundingClientRect()), c = { l: Math.min(...rs.map(r => r.left)), t: Math.min(...rs.map(r => r.top)), r: Math.max(...rs.map(r => r.right)), b: Math.max(...rs.map(r => r.bottom)) };
    const under = ['#tools', '#zoompill', '#minimap', 'header', '#bottombar'].filter(s => { const m = $(s).getBoundingClientRect(); return c.r > m.left && c.l < m.right && c.b > m.top && c.t < m.bottom; }); return { z: zoom, under, inView: c.l >= 0 && c.t >= 0 && c.r <= innerWidth && c.b <= innerHeight, c }; }, which);
  await check('Zoom to selection: one card and several fill the view, clear of the bars and of a big minimap', async () => {
    await fresh(); await ev(() => mmResize(420, 280)); await ev(id => select(id), ids[6]); await keys('z', 's'); const a = await shown([ids[6]]); await shot('zm-selection.png');
    await ev(ids => { select(null); setMsel(ids); }, [ids[6], ids[7], ids[11]]); await pct(); await sleep(300); await pick('Zoom to selection'); const c = await shown([ids[6], ids[7], ids[11]]); await ev(() => mmReset());
    return must(a.z === 2 && a.inView && !a.under.length && c.z < 2 && c.z > .5 && c.inView && !c.under.length, { a, c }); });
  await check('Z then E, R, 1 and capital letters; nothing is added to the board and the Draw menu stays shut', async () => {
    await fresh(1.6); await keys('z', 'r'); const r = await st(); await fresh(1.6); await keys('z', '1'); const one = await st(); await fresh(); await keys('z', 'e'); const e = await st(); await fresh(1.6); await keys('Z', 'R'); const cap = await st();
    await fresh(1.6); await ev(id => select(id), ids[2]); await keys('z', 's'); const s = await st(); return must(r.z === 1 && one.z === 1 && e.z < 1 && cap.z === 1 && s.z === 2 && [r, one, e, cap, s].every(x => x.n === 12 && !x.draw && !x.hint), { r, one, e, cap, s }); });
  await check('Z then S with nothing selected: a short message, nothing else', async () => { await fresh(1.6); await keys('z', 's'); const s = await st(), t = await ev(() => $('#toast').textContent); return must(s.z === 1.6 && !s.draw && s.n === 12 && /Select a card first/.test(t), { s, t }); });
  await check('The hint sits by the zoom pill, shows the choices, and goes away after about 1.5 s', async () => {
    await fresh(); await p.keyboard.press('z'); await sleep(300);
    const h1 = await ev(() => { const e = document.querySelector('.zoomhint'), r = e.getBoundingClientRect(), q = $('#zoompill').getBoundingClientRect(); return { t: [...e.children].map(x => x.textContent).join('|'), off: e.querySelectorAll('.off').length, gap: q.top - r.bottom, left: r.left - q.left, role: e.getAttribute('role') }; });
    await sleep(700); const at1 = (await st()).hint; await sleep(800); const at2 = (await st()).hint; await p.keyboard.press('e'); await sleep(600); const s = await st(); return must(h1.t === 'EEverything|SSelection|R1100%' && h1.off === 1 && h1.gap > 0 && h1.gap < 16 && h1.left === 0 && h1.role === 'status' && at1 && !at2 && s.z === 1, { h1, at1, at2, s }); });
  await check('Esc only closes the hint; any other key closes it and does its usual job; S and R alone keep theirs', async () => {
    await fresh(); await ev(id => select(id), ids[1]); await p.keyboard.press('z'); await p.keyboard.press('Escape'); await sleep(250); const a = await st(); await ev(() => select(null)); await p.keyboard.press('z'); await p.keyboard.press('n'); await sleep(400); const n = await st(); await ev(() => { document.activeElement.blur(); undo(); }); await sleep(300);
    await fresh(); await keys('r'); const r = await st(); await ev(() => { document.activeElement.blur(); undo(); }); await sleep(300); await fresh(); await keys('s'); const s = await st(); await keys('Escape'); await fresh();
    await p.keyboard.press('z'); await p.keyboard.down('Control'); await p.keyboard.press('a'); await p.keyboard.up('Control'); await sleep(200); const all = await ev(() => msel.size); return must(!a.hint && a.sel === ids[1] && !n.hint && n.n === 13 && r.n === 13 && s.draw && s.z === 1 && all === 12, { a, n, r, s, all }); });
  await check('Never while typing, never with Ctrl (that is undo), never over a dialog, another menu or a tool’s screen', async () => {
    await fresh(); const out = {}; await ev(id => focusCard(id), ids[1]); await p.keyboard.type('zer'); out.typing = (await st()).hint; out.text = await ev(id => S.cards[id].text, ids[1]); await ev(() => document.activeElement.blur());
    await fresh(); await ev(() => { checkpoint(); makeCard('note', cur, { x: 10, y: 10, text: 'x' }); save(); render(); }); await p.keyboard.down('Control'); await p.keyboard.press('z'); await p.keyboard.up('Control'); await sleep(300); out.ctrl = await st();
    await ev(() => openShortcuts()); await sleep(300); await ev(() => document.activeElement.blur()); await p.keyboard.press('z'); out.dialog = (await st()).hint; out.sheet = await ev(() => [...document.querySelectorAll('#scSheet .scrow')].filter(r => /^Zthen/.test(r.textContent)).length); await p.keyboard.press('Escape'); await sleep(300);
    await ev(id => openCardMenu(id, { clientX: 500, clientY: 300 }), ids[1]); await sleep(200); await p.keyboard.press('z'); out.pop = (await st()).hint; await fresh(); await ev(() => setTool('map')); await sleep(900); await p.keyboard.press('z'); out.map = (await st()).hint; await ev(() => setTool('board')); await sleep(800);
    return must(!out.typing && /zer/.test(out.text) && !out.ctrl.hint && out.ctrl.n === 12 && !out.dialog && out.sheet === 3 && !out.pop && !out.map, out); });
  await check('In focus mode Z works too', async () => { await fresh(1.6); await ev(() => setFocusMode(true)); await sleep(400); await keys('z', 'r'); const s = await st(); await ev(() => setFocusMode(false)); await sleep(400); return must(s.z === 1, s); });
  await check('A phone: the menu is a sheet with 44 px rows and no minimap row; a double tap still means 100%', async () => {
    await p.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true }); /* this loads the page again */ await ready(p); await ev(id => openBoard(id), ids[0]); await fresh(1.6); const pt = await ev(() => { const r = $('#zoomPct').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; }); await p.touchscreen.tap(pt.x, pt.y); await sleep(500); await shot('zm-phone.png');
    const m = await ev(() => ({ sheet: !!document.querySelector('.sheetpop .zoommenu'), h: Math.min(...[...document.querySelectorAll('.zoommenu button')].map(x => x.offsetHeight)), mm: /minimap/i.test(document.querySelector('.zoommenu').textContent), wide: document.documentElement.scrollWidth })); await fresh(1.6);
    await p.touchscreen.tap(pt.x, pt.y); await p.touchscreen.tap(pt.x, pt.y); await sleep(900); const s = await st(); await p.setViewport({ width: 1300, height: 860 }); await sleep(500); return must(pt.w >= 44 && pt.h >= 44 && m.sheet && m.h >= 44 && !m.mm && m.wide <= 390 && s.z === 1 && !s.menu, { pt, m, s }); });
  await ready(p); await ev(id => openBoard(id), ids[0]);

  await check('A live session: zooming and panning in one window sends nothing at all, and the other window stays where it is (both ways)', async () => {
    await fresh(); await p.click('#collabBtn'); await sleep(400); await ev(() => document.querySelector('.costart').click()); if (!await until(() => ev(() => CO.s && CO.s.state === 'in'))) throw new Error('the session did not start');
    const { link, pin } = await ev(() => { const r = { link: CO.s.link, pin: CO.s.pin }; CO.dlg.close(); return r; }), g = await open(link); await until(() => g.evaluate(() => document.querySelectorAll('.copind').length === 6));
    await g.evaluate(() => { document.querySelector('.cobody input[aria-label="Your name"]').value = 'Guest'; document.querySelector('.copind').focus(); }); await g.keyboard.type(pin, { delay: 20 }); await sleep(250); await g.evaluate(() => { if (!CO.s && document.querySelectorAll('.copind').length === 6 && !document.querySelector('.cojoinstate')) [...document.querySelectorAll('.cobody .btn.pri')].pop().click(); });
    if (!await until(() => ev(() => !!document.querySelector('.coknock')))) throw new Error('no knock'); await ev(() => [...document.querySelectorAll('.coknock button')].find(x => x.textContent === 'Let in as editor').click());
    if (!await until(() => g.evaluate(id => CO.s && CO.s.state === 'in' && !!S.cards[id], ids[0]))) throw new Error('not let in'); await g.evaluate(id => openBoard(id), ids[0]);
    for (const w of [p, g]) await w.evaluate(() => { window.__sent = []; window.__raw = 0; const f = coSend; coSend = (to, m) => { __sent.push(m); return f(to, m); }; // every message goes through here, before it is sealed
      for (const P of [WebSocket.prototype, RTCDataChannel.prototype]) { const s = P.send; P.send = function (d) { window.__raw++; return s.call(this, d); }; } }); await sleep(2500);
    const view = w => w.evaluate(() => ({ z: zoom, x: $('#wrap').scrollLeft, y: $('#wrap').scrollTop, cur })), saved = w => w.evaluate(() => JSON.stringify([S.cards, S.conns, S.spaces])), out = [];
    for (const [a, c] of [[p, g], [g, p]]) {
      await a.bringToFront(); await a.mouse.move(700, 400); await a.evaluate(() => { document.activeElement.blur(); setZoom(1); }); await sleep(1500); await a.evaluate(() => { __sent.length = 0; __raw = 0; });
      const v0 = await view(a), w0 = await view(c), d0 = await saved(c);
      await a.keyboard.press('z'); await a.keyboard.press('e'); await sleep(700); const far = await view(a); await a.evaluate(() => { $('#zoomPct').click(); [...document.querySelectorAll('.zoommenu button')].find(x => x.textContent === '200%').click(); }); await sleep(800);
      await a.keyboard.down('Control'); await a.mouse.wheel({ deltaY: 200 }); await a.keyboard.up('Control'); await sleep(500); await a.mouse.wheel({ deltaX: 240, deltaY: 300 }); await sleep(500); await a.evaluate(() => { toggleMinimap(true); mmResize(300, 200); $('#wrap').scrollBy(150, 100); saveNow(); }); await sleep(2500);
      const v1 = await view(a), w1 = await view(c), r = await a.evaluate(() => ({ kinds: __sent.map(m => JSON.stringify(m).slice(0, 80)), raw: __raw }));
      const moved = far.z !== v0.z && v1.z !== v0.z && v1.x !== v0.x && v1.y !== v0.y, still = JSON.stringify(w0) === JSON.stringify(w1) && d0 === await saved(c);
      await a.evaluate(id => { S.cards[id].x += 7; save(); }, ids[3]); const heard = await until(() => a.evaluate(() => __sent.length > 0 && __raw > 0)), there = await until(async () => await c.evaluate(id => S.cards[id].x, ids[3]) === await a.evaluate(id => S.cards[id].x, ids[3])); // the watch does work: a real change is sent
      out.push({ moved, still, r, heard, there: !!there }); }
    return must(out.every(o => o.moved && o.still && !o.r.kinds.length && o.r.raw === 0 && o.heard && o.there), out); });
  await b.close(); relay.kill();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
