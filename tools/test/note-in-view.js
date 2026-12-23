// #90: a card you add is always seen. When the middle of the view is full, it still goes to the nearest free spot (never
// on another card), and the view glides just enough to show it, clear of the bars and the minimap; also on a phone and
// when you type at once. A card already in view never moves the view. Usage: node test/note-in-view.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.setRequestInterception(true); p.on('request', r => /^(http:\/\/localhost|data:|blob:)/.test(r.url()) ? r.continue() : r.abort());
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('saveme.previews', 'off'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const load = async (width, height, phone) => { await p.setViewport({ width, height, isMobile: !!phone, hasTouch: !!phone }); await p.goto(APP, { waitUntil: 'load' });
    await p.waitForFunction(() => typeof started !== 'undefined' && started && S && S.cards, { timeout: 60000 }); await sleep(900); };
  // a new board with rows of cards all over it (gaps too small for a new one), seen from its middle at this zoom
  const full = (z, o = {}) => p.evaluate(async (z, o) => {
    if (document.activeElement) document.activeElement.blur(); select(null);
    openBoard((window._home = window._home || cur)); await new Promise(r => setTimeout(r, 150));
    const bd = makeCard('board', cur, { title: 'Full board' }); save(); openBoard(bd.id); await new Promise(r => setTimeout(r, 300));
    const n = o.n || 12; for (let i = 0; i < n * n; i++) makeCard('shape', cur, { kind: 'rect', x: (i % n) * 220, y: Math.floor(i / n) * 140, w: 200, h: 120, text: 'Card ' + (i + 1) });
    save(); render(); setZoom(z); const w = $('#wrap'); w.scrollLeft = n * 110 * z - w.clientWidth / 2; w.scrollTop = n * 70 * z - w.clientHeight / 2; await new Promise(r => setTimeout(r, 350));
    window._ids = new Set(Object.keys(S.cards));
  }, z, o);
  // the new card: on screen, clear of every bar, and on no other card
  const look = pick => p.evaluate(pick => {
    const ids = Object.keys(S.cards).filter(k => !window._ids.has(k) && !S.cards[k].trashed && S.cards[k].board === cur), id = pick === 'first' ? ids[0] : ids[ids.length - 1];
    const el = id && canvas().querySelector(`.card[data-id="${id}"]`); if (!el) return { none: true, ids: ids.length };
    const box = e => { const r = e.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) }; };
    const c = box(el), w = $('#wrap'), v = box(w), name = el.querySelector(':scope > .ftitle'); if (name) c.t = Math.min(c.t, box(name).t);
    const hits = (a, o) => a.l < o.r && o.l < a.r && a.t < o.b && o.t < a.b;
    const under = [...document.querySelectorAll('header, .tbcenter, #tools, #zoompill, #bottombar, #minimap')].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && hits(c, box(e))).map(e => e.id || e.className || 'header');
    const m = rectOf(id), on = S.cards[id].type === 'frame' ? [] : children(cur).filter(k => k.id !== id && !['frame', 'draw'].includes(k.type)).filter(k => { const r = rectOf(k.id); return r && m.x < r.x + r.w && r.x < m.x + m.w && m.y < r.y + r.h && r.y < m.y + m.h; }).map(k => k.text || k.type);
    return { c, v, inView: c.l >= v.l && c.t >= v.t && c.r <= v.r && c.b <= v.b, under, on, zoom, sx: Math.round(w.scrollLeft), sy: Math.round(w.scrollTop), typing: el.contains(document.activeElement), count: ids.length };
  }, pick);
  const seen = r => { if (!(r.inView && !r.under.length && !r.on.length)) throw new Error(JSON.stringify(r)); return r; };
  const view = () => p.evaluate(() => ({ x: $('#wrap').scrollLeft, y: $('#wrap').scrollTop, z: zoom }));
  const rail = t => p.click(`#tools [data-tool="${t}"]`);

  await load(1300, 860);
  for (const z of [1, 2, 3]) await check(`Rail → Note on a full board at ${z * 100}%: seen whole, clear of the bars, on no other card, with the text cursor in it; the zoom stays`, async () => {
    await full(z); await rail('note'); await sleep(900); const r = seen(await look()); if (!(r.typing && r.zoom === z)) throw new Error(JSON.stringify(r)); return true; });
  await check('It glides there (one glide, --dur-5), the shortest way: the card ends beside an edge, not in the middle', async () => {
    await full(2); await rail('note'); await sleep(40); const g = await p.evaluate(() => camGlide && canvas().getAnimations().map(a => a.effect.getTiming().duration).includes(dur(5)));
    await sleep(900); const r = seen(await look()), gap = Math.min(r.c.l - r.v.l, r.v.r - r.c.r, r.c.t - r.v.t, r.v.b - r.c.b);
    if (!(g && gap >= 8 && gap <= 200)) throw new Error(JSON.stringify({ g, gap, r })); return true; });
  await check('Key N and typing at once: every letter arrives, and the note is in view as soon as you type', async () => {
    await full(2); await p.keyboard.press('n'); await p.keyboard.type('Q'); const at = await look(); await p.keyboard.type('uick idea', { delay: 15 }); await sleep(900);
    const t = await p.evaluate(() => { const c = S.cards[selected] || {}; return c.text || c.title; }); seen(await look()); if (!(t === 'Quick idea' && at.inView && !at.under.length)) throw new Error(JSON.stringify({ t, at })); return true; });
  await check('Undo removes the card again', async () => {
    await full(2); await p.keyboard.press('n'); await p.keyboard.type('Goes away'); await sleep(900); seen(await look());
    await p.evaluate(() => document.activeElement.blur()); await sleep(600);
    for (let i = 0; i < 3 && (await look()).count; i++) { await p.keyboard.down('Control'); await p.keyboard.press('z'); await p.keyboard.up('Control'); await sleep(600); }
    const r = await p.evaluate(() => children(cur).length); if (r !== 144) throw new Error('cards on the board: ' + r); return true; });
  await check('Every other kind from a key (shape, text, to-do) and a link after its address box: seen', async () => {
    for (const k of ['r', 't', 'c']) { await full(2); await p.keyboard.press(k); await sleep(900); try { seen(await look()); } catch (e) { throw new Error(k + ' ' + e.message); } }
    await full(2); await p.keyboard.press('k'); await sleep(400); await p.keyboard.type('example.org/page'); await p.keyboard.press('Enter'); await sleep(1000); seen(await look()); return true; });
  await check('A picture (from a file, and from a link): seen whole', async () => {
    await full(2); await p.evaluate(async () => { const c = document.createElement('canvas'); c.width = 560; c.height = 400; const g = c.getContext('2d'); g.fillStyle = '#468'; g.fillRect(0, 0, 560, 400);
      const f = new File([await new Promise(r => c.toBlob(r, 'image/png'))], 'p.png', { type: 'image/png' }); pendingImageCentre = true; await addImages([f], null); });
    await sleep(1000); seen(await look());
    await full(2); await p.evaluate(() => { const v = viewCenter(); addCard('image', v.x, v.y, { src: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', w: 280 }, { centre: true }); }); await sleep(1000); seen(await look()); return true; });
  await check('Pasted text, a note joined to a card (Tab), one from its ＋ menu, and a video from the Add menu: seen', async () => {
    const mid = () => p.evaluate(() => { const v = viewCenter(); return children(cur).slice().sort((a, b) => Math.hypot(a.x - v.x, a.y - v.y) - Math.hypot(b.x - v.x, b.y - v.y))[0].id; });
    const ways = { paste: () => p.evaluate(() => addFromText('Some words from elsewhere')), tab: async () => { const id = await mid(); await p.evaluate(id => select(id), id); await p.keyboard.press('Tab'); },
      plus: async () => { const id = await mid(); await p.evaluate(id => insertFrom(id, 'todo'), id); },
      video: async () => { await p.evaluate(() => { addAtPoint(viewCenter(), 'video'); }); await sleep(400); await p.keyboard.type('example.org/video'); await p.keyboard.press('Enter'); } };
    for (const [k, f] of Object.entries(ways)) { await full(2); await f(); await sleep(1000); try { seen(await look()); } catch (e) { throw new Error(k + ' ' + e.message); } } return true; });
  await check('Several links pasted at once: the first one is in view (the view doesn’t run to the last)', async () => {
    await full(1); await p.evaluate(() => addFromText(Array.from({ length: 12 }, (_, i) => 'https://example.org/' + i).join('\n'))); await sleep(1100); const r = await look('first'); if (!(r.inView && !r.under.length && r.count === 12)) throw new Error(JSON.stringify(r)); return true; });
  await check('Added where the minimap is (Add menu on that spot): the view moves until the card is clear of it', async () => {
    await full(1, { n: 2 }); await p.evaluate(() => { const m = $('#minimap').getBoundingClientRect(); addAtPoint(canvasPos({ clientX: m.left + 10, clientY: m.top - 30 }), 'note'); }); await sleep(900); seen(await look()); return true; });
  await check('A card already in view moves nothing: no glide, same scroll (rail, key, Add menu)', async () => {
    for (const how of ['rail', 'key', 'menu']) { await full(1, { n: 3 }); await p.evaluate(() => { $('#wrap').scrollLeft = 60; $('#wrap').scrollTop = 40; }); await sleep(200); const v0 = await view();
      if (how === 'rail') await rail('note'); else if (how === 'key') await p.keyboard.press('n'); else await p.evaluate(() => { const r = $('#wrap').getBoundingClientRect(); addAtPoint(canvasPos({ clientX: r.left + 760, clientY: r.top + 200 }), 'note'); });
      const g = await p.evaluate(() => !!camGlide); await sleep(700); const v1 = await view(), r = seen(await look());
      if (g || v0.x !== v1.x || v0.y !== v1.y || v0.z !== v1.z) throw new Error(JSON.stringify({ how, g, v0, v1, r })); } return true; });
  await check('A card bigger than the view (a frame at 200%): its top left, with its name, is in view', async () => {
    await full(2); await p.keyboard.press('f'); await sleep(1000); const r = await look(), v = r.v;
    if (!(r.c.r - r.c.l > v.r - v.l && r.c.l >= v.l && r.c.l <= v.l + 60 && r.c.t >= v.t && r.c.t <= v.t + 60)) throw new Error(JSON.stringify(r)); return true; });
  await check('Reduced motion: the view jumps there, no glide', async () => {
    await full(2); await p.evaluate(() => setMotionPref('reduce')); await rail('note'); const g = await p.evaluate(() => !!camGlide); await sleep(300); const r = await look(); await p.evaluate(() => setMotionPref('device')); seen(r); if (g) throw new Error('glide'); return true; });
  await load(390, 780, true);
  await check('Phone, 100%: a note from the rail is seen whole, clear of the bars', async () => {
    await full(1); await rail('note'); await sleep(900); seen(await look()); return true; });
  await check('Phone, 200% (the note is wider than the screen): its top left is in view, clear of the bars, also when typing at once', async () => {
    for (const typing of [false, true]) { await full(2); await rail('note'); if (typing) await p.keyboard.type('Hi'); await sleep(900); const r = await look(), v = r.v;
      if (!(r.c.l >= v.l && r.c.l <= v.l + 40 && r.c.t >= v.t && r.c.b <= v.b && !r.under.length && !r.on.length && r.typing)) throw new Error(JSON.stringify(r)); } return true; });
  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
