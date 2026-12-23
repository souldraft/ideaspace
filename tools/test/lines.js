// #47: lines on a board: thin and thick, a note put on a line, and "use this look for new lines". Usage: node test/lines.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
  await p.setRequestInterception(true); p.on('request', r => /^(http:\/\/localhost|data:|blob:)/.test(r.url()) ? r.continue() : r.abort());
  await p.evaluateOnNewDocument(() => { for (const k of ['saveme.seenHowTo', 'ideaspace.seenStart', 'ideaspace.tourDone']) localStorage.setItem(k, '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const load = async (width, height, phone) => { await p.setViewport({ width, height, isMobile: !!phone, hasTouch: !!phone }); await p.goto(APP, { waitUntil: 'load' });
    await p.waitForFunction(() => typeof started !== 'undefined' && started && S && S.cards, { timeout: 60000 }); await sleep(700); };
  const is = (ok, got) => { if (!ok) throw new Error(JSON.stringify(got)); return true; };

  const fresh = (o = {}) => p.evaluate(async o => { select(null); selectConn(null); openBoard((window._home = window._home || cur)); await new Promise(r => setTimeout(r, 150));
    const bd = makeCard('board', cur, { title: 'Lines' }); save(); openBoard(bd.id); await new Promise(r => setTimeout(r, 250));
    window._a = makeCard('note', cur, { x: 80, y: 200, w: 160, text: 'A' }).id; window._z = makeCard('note', cur, { x: 760, y: 200, w: 160, text: 'Z' }).id;
    window._k = addConn(_a, _z, Object.assign({ color: '#1971c2' }, o)); save(); render(); setZoom(1); $('#wrap').scrollTo(0, 0); await new Promise(r => setTimeout(r, 500)); selectConn(_k); await new Promise(r => setTimeout(r, 80)); }, o);
  const bar = async (label, item) => { const at = await p.evaluate(l => { const b = document.querySelector(`#canvas .ctb.free button[aria-label="${l}"]`), r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, top = document.elementFromPoint(x, y); return { x, y, free: !!(top && b.contains(top)) }; }, label); if (!at.free) throw new Error(label + ' is covered'); await p.mouse.click(at.x, at.y); await sleep(120); // by place: the bar is drawn again whenever the lines are
    if (item) { await p.evaluate(t => { const e = [...document.querySelectorAll('.ctbpop button, .ctbmenu button')].find(x => (x.getAttribute('aria-label') || x.textContent).trim() === t); if (!e) throw new Error('no ' + t); e.click(); }, item); await sleep(120); } };
  const line = id => p.evaluate(id => { const k = S.conns[id || _k], g = document.querySelector(`.conn[data-id="${id || _k}"]`), q = getComputedStyle(g.querySelector('.ln')); return { k, w: parseFloat(q.strokeWidth), dash: q.strokeDasharray }; }, id);
  const undoIt = async () => { await p.evaluate(async () => { saveNow(); await saveChain; await undo(); }); await sleep(300); };
  await load(1300, 860);
  await check('Line style offers Thin, Normal and Thick; each is drawn, saved, and Normal leaves nothing behind in the data', async () => {
    await fresh(); await bar('Line style', 'Thick'); await p.evaluate(() => selectConn(null)); const t = await line();
    await p.evaluate(() => selectConn(_k)); await bar('Line style', 'Thin'); await p.evaluate(() => selectConn(null)); const n = await line();
    await p.evaluate(() => selectConn(_k)); await bar('Line style', 'Normal thickness'); await p.evaluate(() => selectConn(null)); const o = await line();
    return is(t.k.width === 4 && t.w === 4 && n.k.width === 1 && n.w === 1 && o.w === 2 && !('width' in o.k), { t, n, o }); });
  await check('The normal grey (dotted) line gets thinner and thicker too', async () => { const w = []; for (const width of [1, undefined, 4]) { await fresh(Object.assign({ color: '#5d5953' }, width ? { width } : {})); await p.evaluate(() => selectConn(null)); w.push((await line()).w); } return is(w[0] < w[1] && w[1] < w[2], w); });
  await check('Thickness: undo takes it back, and it is still there after a reload', async () => {
    await fresh(); await p.evaluate(async () => { saveNow(); await saveChain; }); await bar('Line style', 'Thick'); await undoIt(); const u = await p.evaluate(() => S.conns[_k].width);
    await p.evaluate(async () => { S.conns[_k].width = 4; saveNow(); await saveChain; sessionStorage.k = _k; }); await sleep(300); await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => started && S && S.cards); await sleep(500);
    const r = await p.evaluate(() => S.conns[sessionStorage.k].width); return is(u === undefined && r === 4, { u, r }); });
  await check('A line from a file or a live session: only the known thicknesses get in; an old line comes out as it went in', async () => p.evaluate(() => {
    const s = w => sanitizeConn({ id: 'x1', from: 'a1', to: 'b1', head: 'end', width: w }), old = { id: 'x1', from: 'a1', to: 'b1', head: 'end', color: '#1971c2', dash: true };
    const bad = [99, -1, '4', null, {}, 2, NaN].filter(w => 'width' in s(w)); if (bad.length || s(4).width !== 4 || s(1).width !== 1 || JSON.stringify(sanitizeConn(old)) !== JSON.stringify(old)) throw new Error(JSON.stringify({ bad, old: sanitizeConn(old) })); return true; }));
  await check('"+" puts a note on the line: A → note → Z, same look, the label stays on the first half, the cursor is in the note', async () => {
    await fresh({ width: 4, dash: true, label: 'leads to' }); await bar('Add a note on this line'); await sleep(700);
    const r = await p.evaluate(() => { const n = children(cur).find(c => c.id !== _a && c.id !== _z), ks = Object.values(S.conns).filter(k => [k.from, k.to].includes(n.id)), i = ks.find(k => k.to === n.id), o = ks.find(k => k.from === n.id), q = rectOf(n.id);
      return { gone: !S.conns[_k], n: ks.length, i, o, from: i.from === _a, to: o.to === _z, mid: Math.abs(q.x + q.w / 2 - 500), typing: !!document.activeElement.closest(`.card[data-id="${n.id}"]`) }; });
    return is(r.gone && r.n === 2 && r.from && r.to && r.i.width === 4 && r.o.width === 4 && r.i.dash && r.o.dash && r.i.color === '#1971c2' && r.i.label === 'leads to' && !r.o.label && r.mid < 40 && r.typing, r); });
  await check('One undo takes the note away and brings the old line back', async () => { await fresh({ label: 'x' }); await p.evaluate(async () => { saveNow(); await saveChain; }); await bar('Add a note on this line'); await sleep(500); await undoIt();
    const r = await p.evaluate(() => ({ cards: children(cur).length, back: !!S.conns[_k], label: (S.conns[_k] || {}).label, lines: Object.values(S.conns).filter(k => [k.from, k.to].includes(_a)).length })); return is(r.cards === 2 && r.back && r.label === 'x' && r.lines === 1, r); });
  await check('The note does not land on a card that is already in the middle', async () => { await fresh(); await p.evaluate(() => { makeCard('note', cur, { x: 390, y: 160, w: 220, text: 'In the way' }); save(); render(); selectConn(_k); }); await sleep(100); await bar('Add a note on this line'); await sleep(600);
    const r = await p.evaluate(() => { const c = children(cur).map(x => ({ t: x.text, r: rectOf(x.id) })), n = c.find(x => !x.t); return c.filter(x => x !== n && n.r.x < x.r.x + x.r.w && x.r.x < n.r.x + n.r.w && n.r.y < x.r.y + x.r.h && x.r.y < n.r.y + n.r.h).map(x => x.t); }); return is(!r.length, r); });
  await check('"Use this look for new lines": the next line you make looks the same (also after a reload); lines already there do not change', async () => {
    await fresh({ color: '#e03131', width: 4, dash: true, head: 'both', elbow: true, label: 'secret' }); await p.evaluate(() => { window._o = addConn(makeCard('note', cur, { x: 80, y: 500 }).id, _z, { color: '#2f9e44' }); save(); render(); selectConn(_k); });
    const before = await p.evaluate(() => JSON.stringify(S.conns[_o])); await bar('More actions', 'Use this look for new lines');
    const kept = await p.evaluate(() => localStorage.getItem('ideaspace.lineLook')); await p.evaluate(async () => { sessionStorage.b = cur; sessionStorage.a = _a; sessionStorage.o = _o; saveNow(); await saveChain; }); await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => started && S && S.cards); await sleep(400);
    const r = await p.evaluate(async () => { openBoard(sessionStorage.b); await new Promise(r => setTimeout(r, 300)); const had = new Set(Object.keys(S.conns)); addChild(sessionStorage.a, 'b'); const k = Object.values(S.conns).find(x => !had.has(x.id)); return { k, old: JSON.stringify(S.conns[sessionStorage.o]) }; });
    return is(r.k.color === '#e03131' && r.k.width === 4 && r.k.dash && r.k.head === 'both' && r.k.elbow && !r.k.label && r.old === before && !/secret|label|from/.test(kept), { r, kept }); });
  await check('"Use the normal look" is offered then, and takes it back; a damaged saved look is ignored', async () => {
    await p.evaluate(() => { window._home = null; }); await fresh(); await bar('More actions', 'Use the normal look for new lines'); const gone = await p.evaluate(() => localStorage.getItem('ideaspace.lineLook'));
    const r = await p.evaluate(() => ['{oops', '5', 'null', '{"color":"url(x)","width":77,"head":"<b>"}'].map(v => { localStorage.setItem('ideaspace.lineLook', v); const l = connStyleFrom(_a); return JSON.stringify(l); })); await p.evaluate(() => localStorage.removeItem('ideaspace.lineLook'));
    return is(gone === null && r.slice(0, 3).every(x => /1971c2/.test(x)) && r[3] === '{"head":"end"}', { gone, r }); });
  await check('#130: choices in the small bar menus have the skin’s look, not grey browser buttons, in both themes', async () => { const out = [];
    for (const dark of [true, false]) { await p.evaluate(d => { document.body.classList.toggle('dark', d); localStorage.removeItem('x'); }, dark); await fresh(); await bar('Line style'); out.push(await p.evaluate(() => [...document.querySelectorAll('.ctbpop button:not(.on)')].map(e => getComputedStyle(e).backgroundColor).filter(c => c !== 'rgba(0, 0, 0, 0)'))); await p.keyboard.press('Escape'); await p.evaluate(() => barClose()); }
    return is(out.every(o => !o.length), out); });
  await load(390, 780, true);
  await check('Phone width: the whole line bar is on the screen and "+" works', async () => { await fresh(); await p.evaluate(() => { S.cards[_z].x = 200; S.cards[_z].y = 480; save(); render(); $('#wrap').scrollTo(0, 0); selectConn(_k); }); await sleep(300);
    const r = await p.evaluate(() => { const q = document.querySelector('.ctb.free').getBoundingClientRect(); return { l: q.left, r: q.right, w: innerWidth }; }); await p.evaluate(() => document.querySelector('.tbins').click()); await sleep(500); const n = await p.evaluate(() => children(cur).length); return is(r.l >= 0 && r.r <= r.w && n === 3, { r, n }); });

  await b.close(); let bad = 0; for (const [ok, n, d] of results) { if (!ok) bad++; console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (d ? '  →  ' + d : '')); }
  console.log(`${results.length - bad} passed, ${bad} failed.`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
