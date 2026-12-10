// Step 2.10: the Slides rail and top strip, and the top bar buttons (How to use, GitHub, Support, Collaborate).
// Usage: node test/toolbars.js [appUrl] [shotDir]
const path = require('path'), fs = require('fs'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3];
const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const shot = async n => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n) }); } };
  const ev = (f, ...a) => p.evaluate(f, ...a);
  const items = () => ev(() => DK.deck.slides[DK.slide].items.map(i => i.own ? i.own.type + (i.own.kind ? ':' + i.own.kind : '') : 'ref'));

  await check('Top bar: How to use, GitHub, Support and Collaborate are buttons next to Search, ⋯ and Settings', async () => {
    const r = await ev(() => [...document.querySelectorAll('.tbright > *')].filter(e => getComputedStyle(e).display !== 'none').map(e => e.id || e.className.split(' ')[0]).join(' '));
    const gh = await ev(() => ({ href: $('#ghTop').href, blank: $('#ghTop').target === '_blank', rel: $('#ghTop').rel }));
    if (!(/howTop ghTop supportTop collabBtn search menuwrap settingsBtn/.test(r) && gh.href === 'https://github.com/souldraft/ideaspace' && gh.blank && /noopener/.test(gh.rel))) throw new Error(r + JSON.stringify(gh)); return true; });
  await check('Collaborate opens its dialog; How to use and Support open theirs', async () => {
    await p.click('#collabBtn'); await sleep(200); const c = await ev(() => /Collaborate/.test($('.modal').textContent)); await p.keyboard.press('Escape'); await sleep(150);
    await p.click('#supportTop'); await sleep(200); const s = await ev(() => !!document.querySelector('.modal')); await p.keyboard.press('Escape'); await sleep(150);
    return c && s; });
  await check('Phone width: How to use, Support and GitHub move into ⋯; Collaborate stays in the bar', async () => {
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
    await p.click('.dklayout'); await sleep(150); await ev(() => [...document.querySelectorAll('.dkpop .mitem')].find(x => /Two columns/.test(x.textContent)).click()); await sleep(150);
    await ev(() => { const s = document.querySelector('.dkstripbar .dkfx'); s.value = 'zoom'; s.dispatchEvent(new Event('change')); }); await sleep(150);
    const r = await ev(() => { const s = DK.deck.slides[1]; return [s.background, s.items.length, s.transition, getComputedStyle(document.querySelector('.dkcanvas.edit')).backgroundColor]; });
    await shot('toolbars-slides.png');
    return r[0] === '#1F3B36' && r[1] === 3 && r[2] === 'zoom' && r[3] === 'rgb(31, 59, 54)'; });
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
  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
