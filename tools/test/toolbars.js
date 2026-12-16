// Step 2.10: the Slides and Map rails, the Slides top strip, and the top bar buttons (How to use, GitHub, Support, Collaborate).
// Usage: node test/toolbars.js [appUrl] [shotDir]
const path = require('path'), fs = require('fs'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3];
const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const shot = async n => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n) }); } };
  const ev = (f, ...a) => p.evaluate(f, ...a);
  const items = () => ev(() => DK.deck.slides[DK.slide].items.map(i => i.own ? i.own.type + (i.own.kind ? ':' + i.own.kind : '') : 'ref'));

  await check('Top bar (#57): Collaborate sits next to Search, ⋯ and Settings; How to use, GitHub and Support are in ⋯ (the GitHub link stays safe)', async () => {
    const r = await ev(() => [...document.querySelectorAll('.tbright > *')].filter(e => getComputedStyle(e).display !== 'none').map(e => e.id || e.className.split(' ')[0]).join(' '));
    const gh = await ev(() => ({ href: $('#ghTop').href, blank: $('#ghTop').target === '_blank', rel: $('#ghTop').rel }));
    if (!(/collabBtn search menuwrap settingsBtn/.test(r) && !/howTop|ghTop|supportTop/.test(r) && gh.href === 'https://github.com/souldraft/ideaspace' && gh.blank && /noopener/.test(gh.rel))) throw new Error(r + JSON.stringify(gh)); return true; });
  await check('Collaborate opens its dialog; How to use and Support open theirs', async () => {
    await p.click('#collabBtn'); await p.waitForSelector('.modal', { timeout: 3000 }); const c = await ev(() => /Collaborate/.test($('.modal').textContent)); await p.keyboard.press('Escape'); await sleep(150);
    await p.click('#moreBtn'); await sleep(200); await p.click('#supportBtn'); await sleep(200); const s = await ev(() => !!document.querySelector('.modal')); await p.keyboard.press('Escape'); await sleep(150);
    return c && s; });
  await check('Phone width: How to use, Support and GitHub are in ⋯ (as on every screen); Collaborate stays in the bar', async () => {
    await p.setViewport({ width: 390, height: 820 }); await sleep(300);
    const r = await ev(() => ({ top: ['howTop', 'ghTop', 'supportTop'].map(i => getComputedStyle($('#' + i)).display), collab: getComputedStyle($('#collabBtn')).display, menu: [...document.querySelectorAll('#moreMenu .inmenu')].map(e => getComputedStyle(e).display) }));
    await p.setViewport({ width: 1300, height: 860 }); await sleep(200);
    if (!(r.top.every(d => d === 'none') && r.collab !== 'none' && r.menu.every(d => d === 'flex'))) throw new Error(JSON.stringify(r)); return true; });

  await ev(async () => { await store.tools.putToolDoc('decks', { id: 'tb', title: 'Toolbars', spaceId: null, tags: [], size: '16:9', frozen: false, slides: [{ id: 's1', title: 'One', items: [] }, { id: 's2', title: 'Two', items: [] }] }); await openDeckAt('tb', 0); });
  await sleep(800);
  await check('Slides rail: 12 tools in order, Trash last under a divider; every tooltip shows its shortcut', async () => {
    const r = await ev(() => { const kids = [...document.querySelector('.dkrail').children]; return { order: kids.map(k => k.dataset.tool || (k.classList.contains('rdiv') ? '|' : '?')).join(' '), tips: kids.filter(k => k.dataset.tool).map(k => k.getAttribute('aria-label')) }; });
    if (r.order !== 'select heading text picture shape pen highlight eraser sticky sources background | trash') throw new Error(r.order);
    if (!r.tips.every(t => /\(([A-Z]|Del)\)$/.test(t) || / — /.test(t))) throw new Error(r.tips.join(' / ')); return true; });
  await check('Disabled tools stay visible and say why (Trash with nothing selected)', async () => {
    const t = await ev(() => { const b = document.querySelector('.dkrail [data-tool=trash]'); return [b.getAttribute('aria-disabled'), b.getAttribute('aria-label'), getComputedStyle(b).display]; });
    return t[0] === 'true' && /Select something/.test(t[1]) && t[2] !== 'none'; });
  const canvasBox = () => p.$('.dkcanvas.edit').then(c => c.boundingBox());
  await check('Pen (P): a stroke becomes its own item; it can be selected, moved and deleted', async () => {
    await p.keyboard.press('p'); await sleep(150); const bb = await canvasBox();
    await p.mouse.move(bb.x + 100, bb.y + 200); await p.mouse.down(); for (let i = 0; i < 12; i++) await p.mouse.move(bb.x + 100 + i * 15, bb.y + 200 + (i % 2) * 20); await p.mouse.up(); await sleep(200);
    const a = await items(); await p.keyboard.press('v'); await sleep(150);
    const it = await ev(() => DK.deck.slides[0].items[0]); const k = bb.width / 960;
    await p.mouse.click(bb.x + (it.x + it.w / 2) * k, bb.y + (it.y + it.h / 2) * k); await sleep(150);
    const sel = await ev(() => DK.sel === DK.deck.slides[0].items[0].id);
    await p.keyboard.press('ArrowRight'); const moved = await ev(x => DK.deck.slides[0].items[0].x === x + 1, it.x);
    await p.keyboard.press('Delete'); await sleep(150); const gone = (await items()).length === 0;
    await ev(() => deckHistory('undo')); await sleep(150);
    if (!(a.join() === 'ink:pen' && sel && moved && gone && (await items()).length === 1)) throw new Error(JSON.stringify({ a, sel, moved, gone })); return true; });
  await check('Highlighter (M) and Eraser (E): the eraser removes strokes only, in one undo step', async () => {
    await ev(() => { DK.sel = null; addOwn({ type: 'text', text: 'Keep me', style: { size: 24 } }, 600, 300, 200, 60); }); await sleep(150); await p.keyboard.press('Escape'); await sleep(100);
    await p.keyboard.press('m'); await sleep(150); const bb = await canvasBox(), k = bb.width / 960;
    await p.mouse.move(bb.x + 300 * k, bb.y + 400 * k); await p.mouse.down(); await p.mouse.move(bb.x + 500 * k, bb.y + 405 * k, { steps: 6 }); await p.mouse.up(); await sleep(200);
    const before = await items();
    await p.keyboard.press('e'); await sleep(150);
    const sweep = async (x0, y0, x1, y1) => { await p.mouse.move(bb.x + x0 * k, bb.y + y0 * k); await p.mouse.down(); await p.mouse.move(bb.x + x1 * k, bb.y + y1 * k, { steps: 30 }); await p.mouse.up(); await sleep(200); };
    const pen = await ev(() => DK.deck.slides[0].items[0]); await sweep(pen.x, pen.y + pen.h / 2, pen.x + pen.w, pen.y + pen.h / 2);
    await sweep(300, 402, 500, 402); await sweep(600, 330, 800, 330);
    const after = await items();
    if (!(before.join() === 'ink:pen,text,ink:highlight' && after.join() === 'text')) throw new Error(JSON.stringify({ before, after })); return true; });
  await check('Shape (S): rectangle, circle, line and arrow are drawn by dragging; a click gives a default size', async () => {
    await p.keyboard.press('Escape'); const bb = await canvasBox(), k = bb.width / 960;
    for (const [kind, i] of [['rect', 0], ['ellipse', 1], ['line', 2], ['arrow', 3]]) {
      await p.click('.dkrail [data-tool=shape]'); await sleep(150);
      await ev(n => [...document.querySelectorAll('.dkpop .dkshapeb')][n].click(), i); await sleep(150);
      const x = 80 + i * 200; await p.mouse.move(bb.x + x * k, bb.y + 80 * k); await p.mouse.down();
      if (i < 3) await p.mouse.move(bb.x + (x + 150) * k, bb.y + 180 * k, { steps: 5 }); await p.mouse.up(); await sleep(150);
    }
    const r = await items(); const arrow = await ev(() => DK.deck.slides[0].items.at(-1));
    if (!(r.slice(-4).join() === 'shape:rect,shape:ellipse,shape:line,shape:arrow' && arrow.w >= 200)) throw new Error(JSON.stringify(r)); return true; });
  await check('Sticky (N) is typed on the slide; its colour can change', async () => {
    await ev(() => { DK.sel = null; DK.tool = 'select'; drawDeck(); }); await p.keyboard.press('n'); await sleep(200); await p.keyboard.type('Ask about budget'); await sleep(450);
    await ev(() => [...document.querySelectorAll('.dkside .dksw')].find(b => /C9F0C2/i.test(b.getAttribute('aria-label'))).click()); await sleep(150);
    const it = await ev(() => DK.deck.slides[0].items.at(-1).own); return it.type === 'sticky' && it.text === 'Ask about budget' && it.style.fill === '#C9F0C2'; });
  await check('Slide background (B) and Layout (Two columns) change the slide; Transition is in the top strip', async () => {
    await ev(() => { DK.sel = null; DK.slide = 1; drawDeck(); });
    await p.click('.dkrail [data-tool=background]'); await sleep(150); await ev(() => document.querySelector('.dkpop .dksw[aria-label="Background #1F3B36"]').click()); await sleep(150);
    await p.click('.dklayout'); await sleep(150); await ev(() => [...document.querySelectorAll('.dkpop .dkopt')].find(x => /Two columns/.test(x.textContent)).click()); await sleep(150);
    await p.click('.dkstripbar .dkfxb'); await sleep(150);
    const pop = await ev(() => { const r = document.querySelector('.dkpop').getBoundingClientRect(), a = document.querySelector('.dkfxb').getBoundingClientRect(); return r.top >= a.bottom && r.bottom <= innerHeight; });
    if (!pop) throw new Error('transition popover not under its button / inside the window');
    await ev(() => [...document.querySelectorAll('.dkpop .dkopt')].find(x => x.textContent === 'Zoom').click()); await sleep(150);
    const r = await ev(() => { const s = DK.deck.slides[1]; return [s.background, s.items.length, s.transition, getComputedStyle(document.querySelector('.dkcanvas.edit')).backgroundColor]; });
    await shot('toolbars-slides.png');
    return r[0] === '#1F3B36' && r[1] === 3 && r[2] === 'zoom' && r[3] === 'rgb(31, 59, 54)'; });
  await check('Layout popover: under its button, caption inside, option rows; Esc and an outside click close it; buttons keep their words as tooltips', async () => {
    await p.click('.dklayout'); await sleep(150);
    const r = await ev(() => { const pop = document.querySelector('.dkpop'), a = document.querySelector('.dklayout').getBoundingClientRect(), pr = pop.getBoundingClientRect(); return { under: pr.top >= a.bottom, cap: !!pop.querySelector('.dkcap'), rows: pop.querySelectorAll('.dkopt').length }; });
    await p.keyboard.press('Escape'); await sleep(100); const esc = await ev(() => !document.querySelector('.dkpop:not(.closing)'));
    await p.click('.dklayout'); await sleep(150); await p.mouse.click(5, 400); await sleep(100); const out = await ev(() => !document.querySelector('.dkpop:not(.closing)'));
    const words = await ev(() => { const bar = document.querySelector('.dkstripbar'); return bar.scrollWidth <= bar.clientWidth + 1 && [...bar.querySelectorAll('.dksb')].every(b => b.getAttribute('aria-label') && b.title) && !!bar.querySelector('.dkfreeze[aria-label$="Freeze deck"], .dkfreeze[aria-label$="Unfreeze deck"]'); });
    if (!(r.under && r.cap && r.rows === 4 && esc && out && words)) throw new Error(JSON.stringify({ r, esc, out, words })); return true; });
  await check('Sources (O) lists what comes from other tools; a frozen deck disables the drawing tools and says why', async () => {
    await p.keyboard.press('o'); await sleep(200); const src = await ev(() => /Sources in this deck/.test($('.dkside').textContent));
    await p.keyboard.press('o'); await ev(() => document.querySelector('.dkfreeze').click()); await sleep(200);
    const off = await ev(() => { const b = document.querySelector('.dkrail [data-tool=pen]'); return [b.getAttribute('aria-disabled'), b.getAttribute('aria-label')]; });
    await ev(() => document.querySelector('.dkfreeze').click()); await sleep(150);
    return src && off[0] === 'true' && /frozen/.test(off[1]); });
  await check('Shapes, strokes and stickies are saved, and drawn the same in Present and in the web page export', async () => {
    await ev(async () => { await saveDeck(); }); await sleep(300);
    const r = await ev(async () => { const d = await store.tools.toolDoc('decks', 'tb'), html = await deckHtml(d, {}); return { types: d.slides[0].items.map(i => i.own.type).join(), html: (html.match(/class="dkshape"/g) || []).length, sticky: html.includes('Ask about budget') }; });
    await ev(() => { DK.slide = 0; drawDeck(); }); await ev(() => document.querySelector('.dkplay').click()); await sleep(500);
    const pres = await ev(() => document.querySelectorAll('#dkpresent .dkshape, #present .dkshape, .dkpstage .dkshape').length); await p.keyboard.press('Escape'); await sleep(200);
    if (!(r.types === 'text,shape,shape,shape,shape,sticky' && r.html === 4 && r.sticky && pres >= 1)) throw new Error(JSON.stringify({ r, pres })); return true; });
  await check('Phone width: the rail becomes a bar along the bottom', async () => {
    await p.setViewport({ width: 390, height: 820 }); await sleep(300);
    const r = await ev(() => { const a = document.querySelector('.dkrail').getBoundingClientRect(); return a.bottom >= innerHeight - 12 && a.width > 300; });
    await shot('toolbars-phone.png'); await p.setViewport({ width: 1300, height: 860 }); return r; });

  await check('Add menu opened near the bottom of the board stays inside the window; its first row shows', async () => {
    await ev(() => { setTool('board'); }); await sleep(400);
    const open = () => ev(() => { document.querySelectorAll('.pop').forEach(x => x.remove()); const w = $('#wrap').getBoundingClientRect(); openAddMenu(canvasPos({ clientX: w.left + 300, clientY: w.bottom - 20 }), { clientX: w.left + 300, clientY: w.bottom - 20 }); });
    const inside = () => ev(() => { const pop = document.querySelector('.pop'), pr = pop.getBoundingClientRect(), s = pop.querySelector('.fmsearch').getBoundingClientRect(); return pr.top >= 0 && pr.bottom <= innerHeight && s.top >= pr.top; });
    await open(); await sleep(200); const big = await inside();
    await p.setViewport({ width: 1000, height: 420 }); await sleep(200); await open(); await sleep(200); const small = await inside();
    await shot('toolbars-addmenu-small.png');
    await p.keyboard.press('Escape'); await p.setViewport({ width: 1300, height: 860 }); await sleep(200);
    return big && small; });
  await check('Controls use line icons, not emoji: card bar, style panel and menus; a locked card shows a filled ember lock', async () => {
    const r = await ev(() => { const c = Object.values(S.cards).find(c => c.type === 'note' && c.board === cur); select(c.id); return c.id; }); await sleep(300);
    const txt = await ev(() => [...document.querySelectorAll('.ctb button, #stylePanel button, #moreMenu button')].map(b => b.textContent).join(' '));
    const emo = await ev(t => /[\u{1F512}\u{1F513}\u{1F5D1}\u{1F3A8}\u{1F517}\u{1F39E}]/u.test(t), txt);
    await ev(id => { S.cards[id].locked = true; rerender(id); select(id); }, r); await sleep(200);
    const lockOn = await ev(() => !!document.querySelector('.ctb .lic-lockOn, #stylePanel .lic-lockOn'));
    await ev(id => { S.cards[id].locked = false; rerender(id); }, r);
    if (emo || !lockOn) throw new Error(JSON.stringify({ txt: txt.slice(0, 200), lockOn })); return true; });
  /* ---------------- Map ---------------- */
  await ev(async () => { await store.tools.putToolDoc('maps', { id: 'tbm', title: 'Rail map', spaceId: null, tags: [], kind: 'mind', direction: 'right', rootId: 'a',
    nodes: { a: { text: 'Plan' }, b: { text: 'Design' }, c: { text: 'Build' } }, edges: [{ id: 'e1', from: 'a', to: 'b' }, { id: 'e2', from: 'a', to: 'c' }] });
    setTool('map'); toolDocOpen = 'tbm'; renderTool(); });
  await sleep(1000);
  const nodeAt = id => ev(id => { const r = document.querySelector(`.mpnode[data-id="${id}"]`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, id);
  const empty = () => ev(() => { const r = document.querySelector('.mpscroll').getBoundingClientRect(); return { x: r.right - 120, y: r.bottom - 70 }; });
  const mdoc = () => ev(() => MP.doc);
  await check('Map rail: 11 tools in order, Trash last under a divider; tooltips show shortcuts; unusable ones say why', async () => {
    const r = await ev(() => { const kids = [...document.querySelector('.mprail').children]; return { order: kids.map(k => k.dataset.tool || (k.classList.contains('rdiv') ? '|' : '?')).join(' '), tips: kids.filter(k => k.dataset.tool).map(k => k.getAttribute('aria-label')), layout: document.querySelector('.mprail [data-tool=layout]').getAttribute('aria-disabled') }; });
    if (r.order !== 'select node connector branch group label pen layout mode background | trash') throw new Error(r.order);
    if (!r.tips.every(t => /\((V|N|C|Tab|G|L|P|A|M|B|Del)\)$/.test(t) || / — .*(first|already)/.test(t))) throw new Error(r.tips.join(' / '));
    return r.layout === 'true'; });
  await check('Node (N): choose Diamond, click the map: a new idea in that shape, typed in place', async () => {
    await ev(() => { const b = document.querySelector('.mprail [data-tool=select]'); b.focus(); }); await p.keyboard.press('n'); await sleep(150);
    await ev(() => [...document.querySelectorAll('.dkpop .dkshapeb')].find(b => /Diamond/.test(b.textContent)).click()); await sleep(150);
    const e = await empty(); await p.mouse.click(e.x, e.y); await sleep(200); await p.keyboard.type('Ready?'); await p.keyboard.press('Enter'); await sleep(200);
    const d = await mdoc(), n = Object.values(d.nodes).find(x => x.text === 'Ready?');
    return !!n && n.shape === 'diamond' && Number.isFinite(n.x) && (await ev(() => !!document.querySelector('.mpnode.sh-diamond .mpdia'))); });
  await check('Connector (C): Elbow, drag from one idea to another; click-then-click also joins', async () => {
    await ev(() => document.querySelector('.mprail [data-tool=connector]').click()); await sleep(150);
    await ev(() => [...document.querySelectorAll('.dkpop .dkshapeb')].find(b => /Elbow/.test(b.textContent)).click()); await sleep(150);
    const ids = await ev(() => Object.fromEntries(Object.entries(MP.doc.nodes).map(([k, v]) => [v.text, k])));
    const a = await nodeAt(ids.Design), z = await nodeAt(ids['Ready?']);
    await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(z.x, z.y, { steps: 8 }); await p.mouse.up(); await sleep(200);
    const c = await nodeAt(ids.Build), z2 = await nodeAt(ids['Ready?']); await p.mouse.click(c.x, c.y); await sleep(200); await p.mouse.click(z2.x, z2.y); await sleep(200);
    const d = await mdoc(), e1 = d.edges.find(e => e.from === ids.Design && e.to === ids['Ready?']), e2 = d.edges.find(e => e.from === ids.Build && e.to === ids['Ready?']);
    if (!(e1 && e1.style && e1.style.curve === 'elbow' && e2)) throw new Error(JSON.stringify(d.edges)); return true; });
  await check('Click a line to pick it: change its style, then delete it with Delete; Ctrl+Z brings it back', async () => {
    await p.keyboard.press('Escape'); await sleep(100);
    const ok = await ev(() => MP.doc.edges.find(e => e.style).id);
    const pt = await ev(id => { const h = document.querySelector(`.mphit[data-edge="${id}"]`), L = h.getTotalLength(), q = h.getPointAtLength(L / 2), m = h.getScreenCTM(); return { x: q.x * m.a + m.e, y: q.y * m.d + m.f }; }, ok);
    await p.mouse.click(pt.x, pt.y); await sleep(150);
    const picked = await ev(id => MP.pick && MP.pick.id === id && !!document.querySelector('.mpline.picked'), ok);
    if (!picked) throw new Error('line not picked by a click');
    await ev(() => [...document.querySelectorAll('.mpside .vbtn')].find(b => b.textContent === 'Straight').click()); await sleep(150);
    const st = await ev(id => MP.doc.edges.find(e => e.id === id).style.curve, ok);
    await ev(() => document.querySelector('.mprail [data-tool=trash]').click()); await sleep(150);
    const gone = await ev(id => !MP.doc.edges.some(e => e.id === id), ok);
    await ev(() => mpHistory('undo')); await sleep(150); const back = await ev(id => MP.doc.edges.some(e => e.id === id), ok);
    if (!(st === 'straight' && gone && back)) throw new Error(JSON.stringify({ st, gone, back })); return true; });
  await check('Group box (G): drag around ideas; it is named in the panel and follows them', async () => {
    await ev(() => { MP.pick = null; mpSetTool('group'); }); await sleep(150);
    const r = await ev(() => { const xs = [...document.querySelectorAll('.mpnode')].map(n => n.getBoundingClientRect()); return { x1: Math.min(...xs.map(b => b.left)) - 10, y1: Math.min(...xs.map(b => b.top)) - 10, x2: Math.max(...xs.map(b => b.right)) + 10, y2: Math.max(...xs.map(b => b.bottom)) + 10 }; });
    await p.mouse.move(r.x1, r.y1); await p.mouse.down(); await p.mouse.move(r.x2, r.y2, { steps: 6 }); await p.mouse.up(); await sleep(250);
    await p.keyboard.type('Phase 1'); await sleep(450);
    const d = await mdoc(); return d.groups && d.groups.length === 1 && d.groups[0].members.length === 4 && d.groups[0].label === 'Phase 1' && (await ev(() => /Phase 1/.test(document.querySelector('.mpglabel').textContent))); });
  await check('Label (L): click the map, type, Enter; drag it to move it', async () => {
    await ev(() => { MP.pick = null; drawMap(); document.querySelector('.mprail [data-tool=select]').focus(); }); await p.keyboard.press('l'); await sleep(150);
    const e = await empty(); await p.mouse.click(e.x - 300, e.y - 200); await sleep(200); await p.keyboard.type('Week 1'); await p.keyboard.press('Enter'); await sleep(200);
    const l = (await mdoc()).labels[0], box = await ev(() => { const r = document.querySelector('.mpfree').getBoundingClientRect(); return { x: r.x + 10, y: r.y + 8 }; });
    await p.mouse.move(box.x, box.y); await p.mouse.down(); await p.mouse.move(box.x + 40, box.y + 20, { steps: 5 }); await p.mouse.up(); await sleep(200);
    const l2 = (await mdoc()).labels[0];
    if (!(l.text === 'Week 1' && Math.abs(l2.x - l.x) > 20)) throw new Error(JSON.stringify({ l, l2 })); return true; });
  await check('Pen (P): draw a stroke; Esc, pick it, Delete removes it, undo restores it', async () => {
    await ev(() => { MP.pick = null; mpSetTool('pen'); }); await sleep(150);
    const e = await empty(); await p.mouse.move(e.x - 200, e.y - 120); await p.mouse.down(); for (let i = 0; i < 10; i++) await p.mouse.move(e.x - 200 + i * 12, e.y - 120 + (i % 2) * 14); await p.mouse.up(); await sleep(200);
    const n1 = ((await mdoc()).ink || []).length; await p.keyboard.press('Escape'); await sleep(150);
    const k = await ev(() => { const r = document.querySelector('.mpink').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await p.mouse.click(k.x, k.y); await sleep(150); const picked = await ev(() => MP.pick && MP.pick.t === 'ink');
    await p.keyboard.press('Delete'); await sleep(150); const n2 = ((await mdoc()).ink || []).length;
    await ev(() => mpHistory('undo')); await sleep(150); const n3 = ((await mdoc()).ink || []).length;
    if (!(n1 === 1 && picked && n2 === 0 && n3 === 1)) throw new Error(JSON.stringify({ n1, picked, n2, n3 })); return true; });
  await check('Layout (A) puts ideas back; Flow / Mind map (M) switches; Canvas background (B) colours the map', async () => {
    await ev(() => { MP.pick = null; drawMap(); });
    const before = await ev(() => document.querySelector('.mprail [data-tool=layout]').getAttribute('aria-disabled'));
    await ev(() => document.querySelector('.mprail [data-tool=layout]').click()); await sleep(150);
    const tidy = await ev(() => Object.values(MP.doc.nodes).every(n => !Number.isFinite(n.x)));
    await ev(() => document.querySelector('.mprail [data-tool=mode]').click()); await sleep(150); const kind = await ev(() => MP.doc.kind);
    await ev(() => document.querySelector('.mprail [data-tool=background]').click()); await sleep(150);
    await ev(() => document.querySelector('.dkpop .dksw[aria-label="Background #1F3B36"]').click()); await sleep(200);
    const bg = await ev(() => [MP.doc.background, getComputedStyle(document.querySelector('.mpscroll')).backgroundColor, document.querySelector('.mpscroll').classList.contains('darkbg')]);
    await shot('toolbars-map.png');
    if (!(before === null && tidy && kind === 'flow' && bg[0] === '#1F3B36' && bg[1] === 'rgb(31, 59, 54)' && bg[2])) throw new Error(JSON.stringify({ before, tidy, kind, bg })); return true; });
  await check('Shapes, connector styles, groups, labels, strokes and the background are saved and come back', async () => {
    await ev(async () => { await mpSave(); }); await sleep(300);
    const d = await ev(async () => await store.tools.toolDoc('maps', 'tbm'));
    const ok = Object.values(d.nodes).some(n => n.shape === 'diamond') && d.edges.some(e => e.style && e.style.curve === 'straight') && d.groups.length === 1 && d.labels[0].text === 'Week 1' && d.ink.length === 1 && d.background === '#1F3B36';
    if (!ok) throw new Error(JSON.stringify(d)); return true; });
  await check('Phone width: the map rail becomes a bar along the bottom', async () => {
    await p.setViewport({ width: 390, height: 820 }); await sleep(300);
    const r = await ev(() => { const a = document.querySelector('.mprail').getBoundingClientRect(); return a.bottom >= innerHeight - 12 && a.width > 300; });
    await shot('toolbars-map-phone.png'); await p.setViewport({ width: 1300, height: 860 }); return r; });
  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
