// #94: the slide text toolbar. Text and heading items get font/size, B I U, colour, align, lists and spacing on the
// slim item bar; each is an optional item field, styled the same in the editor, in Present and in Export; old decks
// render exactly as before; Ctrl+B / Ctrl+I work while typing; the bar stays slim (≤ 40 px, ≤ 10 controls, ≥ 24 px targets, no ember).
// Usage: node test/slide-text.js [appUrl]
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
  const look = el => { const c = getComputedStyle(el); return { fw: c.fontWeight, fs: c.fontStyle, td: c.textDecorationLine, color: c.color, ta: c.textAlign, ff: c.fontFamily, size: c.fontSize, lh: c.lineHeight }; };

  // the "before #94" look of a plain old item, measured from ownBody's style rules for an item with no new fields
  await ev(async () => { const d = await store.tools.putToolDoc('decks', { id: 'st94', title: 'Deck', spaceId: null, tags: [], size: '16:9',
    slides: [{ id: 's1', title: '', items: [
      { id: 'a', x: 120, y: 120, w: 500, h: 120, own: { type: 'text', text: 'Hello there', style: { size: 24 } } },
      { id: 'old', x: 120, y: 320, w: 500, h: 120, own: { type: 'text', text: 'Old item', style: { size: 30, align: 'right', color: '#1f1d1a' } } }] }] });
    await setTool('slides'); toolDocOpen = d.id; await renderTool(); });
  await sleep(900);

  await check('An old deck item renders as before (no new fields → no new inline styles; same computed look)', async () => {
    const r = await ev(() => { const el = document.querySelector('.dkcanvas.edit .dki[data-id="old"] .dkc');
      const st = el.style; const extra = ['fontFamily', 'fontWeight', 'fontStyle', 'textDecoration', 'lineHeight'].filter(k => st[k]);
      const c = getComputedStyle(el); return { extra, fw: c.fontWeight, fs: c.fontStyle, td: c.textDecorationLine, ta: c.textAlign, size: c.fontSize, list: !!el.querySelector('ul,ol'), text: el.textContent }; });
    if (r.extra.length || r.fw !== '400' || r.fs !== 'normal' || r.td !== 'none' || r.ta !== 'right' || r.size !== '30px' || r.list || r.text !== 'Old item') throw new Error(JSON.stringify(r)); return true; });

  await ev(() => { DK.sel = 'a'; drawDeck(); }); await sleep(600);
  await check('Text bar: ≤ 40 px tall, ≤ 10 controls, every target ≥ 24 px, no ember on-state', async () => {
    const r = await ev(sel => { const t = document.querySelector(sel); if (!t) return null; const kids = [...t.children].filter(e => !e.classList.contains('tsep') && e.matches('button'));
      const tiny = [...t.querySelectorAll('button')].map(e => e.getBoundingClientRect()).filter(q => q.width < 24 || q.height < 24).length;
      return { h: Math.round(t.getBoundingClientRect().height), n: kids.length, tiny, labels: kids.map(k => k.getAttribute('aria-label')) }; }, BAR);
    if (!(r && r.h <= 40 && r.n <= 10 && !r.tiny)) throw new Error(JSON.stringify(r)); return true; });

  // Bold, Italic, a colour and Centre through the bar: one undo step each
  const u0 = await ev(() => DK.undo.length);
  await ev(sel => document.querySelector(sel + ' button[aria-label="Bold"]').click(), BAR); await sleep(250);
  await ev(sel => document.querySelector(sel + ' button[aria-label="Italic"]').click(), BAR); await sleep(250);
  await ev(sel => document.querySelector(sel + ' .tbcol').click(), BAR); await sleep(250);
  const pickedColour = await ev(() => { const d = [...document.querySelectorAll('.ctbpop .dot')].find(x => x.style.backgroundColor && !/var\(/.test(x.style.backgroundColor)); d.click(); return true; }); await sleep(250);
  await ev(sel => document.querySelector(sel + ' button[aria-label^="Align text"]').click(), BAR); await sleep(250);
  await ev(() => document.querySelector('.ctbpop button[aria-label="Align Centre"]').click()); await sleep(400);

  await check('B, I, colour and centre are saved as item fields, one undo step each', async () => {
    const r = await ev(() => ({ st: deckSlide().items.find(x => x.id === 'a').own.style, undo: DK.undo.length }));
    if (!(r.st.b === true && r.st.i === true && /^#/.test(r.st.color) && r.st.align === 'center' && r.st.size === 24 && r.undo - u0 === 4)) throw new Error(JSON.stringify(r) + ' u0=' + u0); return true; });
  await check('No ember on-state on B / I once on', async () => {
    const r = await ev(sel => [...document.querySelectorAll(sel + ' button[aria-pressed="true"], ' + sel + ' .on')].map(e => getComputedStyle(e).backgroundColor), BAR);
    if (!r.length || r.some(c => /241, 90, 36/.test(c))) throw new Error(JSON.stringify(r)); return true; });

  const want = await ev(() => { const st = deckSlide().items.find(x => x.id === 'a').own.style, d = document.createElement('div'); d.style.color = st.color; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; });
  const lookOf = async sel => ev((sel, look) => { const el = document.querySelector(sel); return el ? (new Function('return ' + look))()(el) : null; }, sel, look.toString());
  const matches = r => r && +r.fw >= 700 && r.fs === 'italic' && r.color === want && r.ta === 'center';
  await check('Editor: the item’s computed style matches its saved fields', async () => {
    const r = await lookOf('.dkcanvas.edit .dki[data-id="a"] .dkedit, .dkcanvas.edit .dki[data-id="a"] .dkc'); if (!matches(r)) throw new Error(JSON.stringify({ r, want })); return true; });
  await check('Thumbnail and Export use the same styling', async () => {
    const r = await ev((look) => { const el = slideCanvas(DK.deck, deckSlide()).querySelector('.dki[data-id="a"] .dkc'); document.body.append(el.closest('.dkcanvas')); const o = (new Function('return ' + look))()(el); el.closest('.dkcanvas').remove(); return o; }, look.toString());
    if (!matches(r)) throw new Error(JSON.stringify(r)); return true; });

  // more controls: underline, font, size preset, bullets and line spacing
  await ev(sel => document.querySelector(sel + ' button[aria-label="Underline"]').click(), BAR); await sleep(250);
  await ev(sel => document.querySelector(sel + ' button[aria-label="Font and size"]').click(), BAR); await sleep(250);
  await ev(() => document.querySelector('.ctbpop button[aria-label="Font: Serif"]').click()); await sleep(300);
  await ev(sel => document.querySelector(sel + ' button[aria-label="Font and size"]').click(), BAR); await sleep(250);
  await ev(() => document.querySelector('.ctbpop button[aria-label="Text size 44"]').click()); await sleep(300);
  await ev(() => { const it = deckSlide().items.find(x => x.id === 'a'); it.own.text = 'One\nTwo\nThree'; drawDeck(); }); await sleep(300);
  await ev(sel => document.querySelector(sel + ' button[aria-label="Lists and line spacing"]').click(), BAR); await sleep(250);
  await ev(() => document.querySelector('.ctbpop button[aria-label="Numbering"]').click()); await sleep(300);
  await ev(sel => document.querySelector(sel + ' button[aria-label="Lists and line spacing"]').click(), BAR); await sleep(250);
  await ev(() => document.querySelector('.ctbpop button[aria-label="Line spacing 1.5"]').click()); await sleep(300);
  await check('Underline, Serif, size 44, numbering and spacing 1.5 are saved', async () => {
    const st = await ev(() => deckSlide().items.find(x => x.id === 'a').own.style);
    if (!(st.u === true && st.font === 'serif' && st.size === 44 && st.list === 'number' && st.lh === 1.5)) throw new Error(JSON.stringify(st)); return true; });

  // Present: the shown slide has the same computed look, and the numbered list
  await ev(() => { DK.sel = null; drawDeck(); }); await sleep(300);
  await ev(() => presentDeck(DK.deck, 0)); await sleep(900);
  await check('Present: same computed style as the saved fields, numbered list shown', async () => {
    const r = await lookOf('.dkcanvas.show .dki[data-id="a"] .dkc');
    const li = await ev(() => document.querySelectorAll('.dkcanvas.show .dki[data-id="a"] .dkc ol li').length);
    if (!(matches(r) && r.td.includes('underline') && /Georgia/.test(r.ff) && r.size === '44px' && parseFloat(r.lh) === 66 && li === 3)) throw new Error(JSON.stringify({ r, li })); return true; });
  await p.keyboard.press('Escape'); await sleep(500);

  // Ctrl+B / Ctrl+I while typing
  await ev(() => { const it = deckSlide().items.find(x => x.id === 'a'); it.own.style = { size: 24 }; DK.sel = 'a'; drawDeck(); }); await sleep(400);
  await ev(() => { const t = document.querySelector('.dkcanvas.edit .dkedit'); t.focus(); t.setSelectionRange(2, 2); }); await sleep(150);
  await p.keyboard.down('Control'); await p.keyboard.press('b'); await p.keyboard.up('Control'); await sleep(300);
  await p.keyboard.down('Control'); await p.keyboard.press('i'); await p.keyboard.up('Control'); await sleep(300);
  await check('Ctrl+B and Ctrl+I toggle bold / italic while typing, and typing goes on in the box', async () => {
    const r = await ev(() => { const t = document.querySelector('.dkcanvas.edit .dkedit'), st = deckSlide().items.find(x => x.id === 'a').own.style, c = getComputedStyle(t);
      return { b: st.b, i: st.i, fw: c.fontWeight, fs: c.fontStyle, focused: document.activeElement === t, pos: t.selectionStart }; });
    if (!(r.b === true && r.i === true && +r.fw >= 700 && r.fs === 'italic' && r.focused && r.pos === 2)) throw new Error(JSON.stringify(r)); return true; });
  await p.keyboard.down('Control'); await p.keyboard.press('b'); await p.keyboard.up('Control'); await sleep(300);
  await check('Ctrl+B again turns bold off; undo brings it back', async () => {
    const off = await ev(() => deckSlide().items.find(x => x.id === 'a').own.style.b);
    await ev(() => deckHistory('undo')); await sleep(300);
    const back = await ev(() => deckSlide().items.find(x => x.id === 'a').own.style.b);
    if (!(off === undefined && back === true)) throw new Error(JSON.stringify({ off, back })); return true; });

  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
