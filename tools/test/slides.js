// Step 2.4: the Slides tool. Slides on boards move into decks; the deck editor (strip, items, notes, undo);
// source status (Up to date / Source changed / Source missing), Update from source, Detach, Freeze deck; Present.
// Usage: node test/slides.js [appUrl] [shotDir]
const path = require('path'), fs = require('fs'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3];
const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
  await p.setViewport({ width: 1400, height: 860 });
  await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const shot = async n => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n) }); } };
  const ev = (f, ...a) => p.evaluate(f, ...a);
  const decks = () => ev(async () => store.v2.toolDocs('decks'));
  const openDeck = async () => { await p.click('#viewSwitch [data-tool-tab="slides"]'); await sleep(400); await p.click('#toolView .tvopen'); await sleep(700); };

  await check('Slides live in the Slides tool here (v3); the board’s Slides panel is gone from ⋯', () => ev(() => SLIDES_TOOL && document.body.classList.contains('v3') && getComputedStyle($('#slidesBtn')).display === 'none'));
  await check('A frame made on a board is a group now', () => ev(() => { const f = makeCard('frame', cur, { x: 3000, y: 3000, w: 300, h: 200 }); const k = f.kind; delete S.cards[f.id]; return k === 'group'; }));
  await check('Slides that come back onto a board (an import) move into a deck; the board keeps a group', async () => {
    await ev(async () => {
      S.cards.sl1 = { id: 'sl1', type: 'frame', board: cur, x: 1000, y: 100, w: 960, h: 540, z: 1, created: 1, title: 'Opening', notes: 'Say hello', order: 1 };
      S.cards.sl2 = { id: 'sl2', type: 'frame', board: cur, x: 2100, y: 100, w: 960, h: 540, z: 1, created: 1, title: 'Plan', order: 2 };
      S.cards.n1 = { id: 'n1', type: 'note', board: cur, x: 1100, y: 200, w: 300, z: 5, created: 1, text: 'Hello audience', color: 'yellow' };
      S.cards.n2 = { id: 'n2', type: 'note', board: cur, x: 2200, y: 200, w: 300, z: 5, created: 1, text: 'Step one' };
      await afterBoardsReplaced();
    }); await sleep(500);
    const r = await ev(async () => { const d = (await store.v2.toolDocs('decks'))[0]; return { n: (await store.v2.toolDocs('decks')).length, slides: d && d.slides.map(s => s.title + ':' + s.items.length).join(), notes: d && d.slides[0].notes, kind: S.cards.sl1.kind, toast: $('#toast').innerText }; });
    if (!(r.n === 1 && r.slides === 'Opening:1,Plan:1' && r.notes === 'Say hello' && r.kind === 'group' && /moved to the Slides tool/.test(r.toast))) throw new Error(JSON.stringify(r)); return true; });
  await check('▶ Present on the board presents its deck (notes with S, → next, Esc closes)', async () => {
    await p.click('#presentBtn'); await sleep(500);
    const a = await ev(() => !!$('#dkpresent') && $('#dkpresent .dkpcount').textContent === '1 / 2' && /Hello audience/.test($('#dkpresent .dkpstage').innerText));
    await p.keyboard.press('ArrowRight'); await sleep(300); await shot('slides-present.png');
    const bb = await ev(() => $('#dkpresent .dkpcount').textContent === '2 / 2' && /Step one/.test($('#dkpresent .dkpstage').innerText));
    await p.keyboard.press('Escape'); await sleep(200);
    const c = await ev(() => !$('#dkpresent'));
    if (!(a && bb && c)) throw new Error(JSON.stringify({ a, bb, c })); return true; });
  await check('Deck editor: strip of 2 slides, the card on the slide, slide title and notes', async () => {
    await openDeck(); await shot('slides-editor.png');
    return ev(() => document.querySelectorAll('.dkslide').length === 2 && /Hello audience/.test($('.dkcanvas.edit').innerText) && $('.dkside input').value === 'Opening' && $('.dkside textarea').value === 'Say hello'); });
  await check('Edit the card on its board → the item says Source changed (not updated by itself)', async () => {
    await ev(async () => { S.cards.n1.text = 'Hello everyone'; saveNow(); await saveChain; });
    await openDeck();
    const r = await ev(() => ({ badge: ($('.dkcanvas.edit .dkbadge') || {}).textContent, upall: !!$('.dkupall'), text: $('.dkcanvas.edit').innerText.includes('Hello audience'), dot: !!$('.dkslide .dkdot.changed') }));
    await shot('slides-changed.png');
    if (!(r.badge === 'Source changed' && r.upall && r.text && r.dot)) throw new Error(JSON.stringify(r)); return true; });
  await check('Select the item → Update from source takes the new text; badge gone; saved', async () => {
    const box = await (await p.$('.dkcanvas.edit .dki')).boundingBox(); await p.mouse.click(box.x + 20, box.y + 20); await sleep(300);
    const side = await ev(() => $('.dkside').innerText); await shot('slides-selected.png');
    await ev(() => [...document.querySelectorAll('.dkside button')].find(x => /Update from source/.test(x.textContent)).click()); await sleep(700);
    const r = await ev(async () => ({ text: $('.dkcanvas.edit').innerText.includes('Hello everyone'), badge: !!$('.dkcanvas.edit .dkbadge'), stored: (await store.v2.toolDocs('decks'))[0].slides[0].items[0].ref.snapshot.content.text }));
    if (!(/Source changed/.test(side) && r.text && !r.badge && r.stored === 'Hello everyone')) throw new Error(JSON.stringify({ side, r })); return true; });
  await check('Drag moves the item; arrow keys nudge it; Ctrl+Z undoes', async () => {
    const box = await (await p.$('.dkcanvas.edit .dki')).boundingBox(); const x0 = await ev(() => DK.deck.slides[0].items[0].x);
    await p.mouse.move(box.x + 30, box.y + 30); await p.mouse.down(); await p.mouse.move(box.x + 90, box.y + 50, { steps: 6 }); await p.mouse.up(); await sleep(200);
    const x1 = await ev(() => DK.deck.slides[0].items[0].x);
    await p.keyboard.press('ArrowRight'); const x2 = await ev(() => DK.deck.slides[0].items[0].x);
    await p.keyboard.down('Control'); await p.keyboard.press('z'); await p.keyboard.press('z'); await p.keyboard.up('Control'); await sleep(200);
    const x3 = await ev(() => DK.deck.slides[0].items[0].x);
    if (!(x1 > x0 + 30 && x2 === x1 + 1 && x3 === x0)) throw new Error(JSON.stringify({ x0, x1, x2, x3 })); return true; });
  await check('＋ Heading: type on the slide; it is saved in the deck as its own item', async () => {
    await p.keyboard.press('Escape'); await ev(() => document.querySelector('.dkrail [data-tool=heading]').click()); await sleep(200);
    await p.keyboard.type('Welcome'); await sleep(800);
    return ev(async () => (await store.v2.toolDocs('decks'))[0].slides[0].items.some(i => i.own && i.own.type === 'heading' && i.own.text === 'Welcome')); });
  await check('New slide, Duplicate, Earlier: order is kept in the deck', async () => {
    await ev(() => document.activeElement.blur()); await p.keyboard.press('Escape');
    await ev(() => $('.dkadd').click()); await sleep(200);
    await ev(() => { const t = $('.dkside input'); t.focus(); t.value = 'Thanks'; t.dispatchEvent(new Event('input')); t.dispatchEvent(new Event('change')); }); await sleep(200);
    await ev(() => [...document.querySelectorAll('.dkstripbar button')].find(x => /Duplicate/.test(x.textContent)).click()); await sleep(200);
    await ev(() => [...document.querySelectorAll('.dkside button')].find(x => /Earlier/.test(x.textContent)).click()); await sleep(900);
    const t = await ev(async () => (await store.v2.toolDocs('decks'))[0].slides.map(s => s.title).join('|'));
    if (t !== 'Opening|Thanks (copy)|Thanks|Plan') throw new Error(t); return true; });
  await check('Detach: the item becomes the deck’s own; its link (backlink) is removed', async () => {
    await ev(() => $('.dkslide').click()); await sleep(200);
    await ev(() => { DK.sel = DK.deck.slides[0].items.find(i => i.ref).id; drawDeck(); }); await sleep(200);
    await ev(() => [...document.querySelectorAll('.dkside button')].find(x => x.textContent === 'Detach').click()); await sleep(800);
    const r = await ev(async () => { const d = (await store.v2.toolDocs('decks'))[0], it = d.slides[0].items.find(i => i.id === DK.sel); return { own: it.own && it.own.text, links: (await store.v2.links()).filter(l => l.to.doc === d.id && l.to.part === it.id).length, side: $('.dkside .mhead').textContent }; });
    if (!(r.own === 'Hello everyone' && r.links === 0 && r.side === 'Made here')) throw new Error(JSON.stringify(r)); return true; });
  await check('Freeze deck: no source is checked; a changed card shows no badge', async () => {
    await p.keyboard.press('Escape');
    await ev(async () => { S.cards.n2.text = 'Step one, changed'; saveNow(); await saveChain; });
    await ev(() => $('.dkfreeze').click()); await sleep(600);
    await openDeck(); await ev(() => document.querySelectorAll('.dkslide')[3].click()); await sleep(200);
    const r = await ev(() => ({ pill: !!$('.dkpill.frozen'), badge: !!$('.dkcanvas.edit .dkbadge'), frozen: DK.deck.frozen }));
    if (!(r.pill && !r.badge && r.frozen)) throw new Error(JSON.stringify(r)); return true; });
  await check('Unfreeze → Source changed; card deleted on its board → Source missing (last copy kept)', async () => {
    await ev(() => $('.dkfreeze').click()); await sleep(300);
    const ch = await ev(() => ($('.dkcanvas.edit .dkbadge') || {}).textContent);
    await ev(async () => { S.cards.n2.trashed = Date.now(); saveNow(); await saveChain; });
    await openDeck(); await ev(() => document.querySelectorAll('.dkslide')[3].click()); await sleep(200);
    const r = await ev(() => ({ badge: ($('.dkcanvas.edit .dkbadge') || {}).textContent, text: /Step one/.test($('.dkcanvas.edit').innerText), pill: !!$('.dkpill.missing') }));
    await shot('slides-missing.png');
    if (!(ch === 'Source changed' && r.badge === 'Source missing' && r.text && r.pill)) throw new Error(JSON.stringify({ ch, r })); return true; });
  await check('Present from the editor starts at the current slide; transitions; notes pane', async () => {
    await ev(() => { DK.deck.slides[1].transition = 'fade'; }); await ev(() => document.querySelectorAll('.dkslide')[0].click());
    await ev(() => $('.dkplay').click()); await sleep(300);
    await p.keyboard.press('s'); await sleep(100);
    const a = await ev(() => !$('#dkpresent .dkpnotes').hidden && /Say hello/.test($('#dkpresent .dkpnotes').innerText) && /Next: Thanks/.test($('#dkpresent .dkpnotes').innerText));
    await p.keyboard.press('ArrowRight'); await sleep(100);
    const fx = await ev(() => $('#dkpresent .dkcanvas').classList.contains('fx-fade'));
    await p.keyboard.press('s'); await p.keyboard.press('Escape'); await sleep(100);
    if (!(a && fx)) throw new Error(JSON.stringify({ a, fx })); return true; });
  await check('After a reload: the deck is kept, nothing moved twice, no slide frames on the board', async () => {
    await sleep(600); await p.reload({ waitUntil: 'load' }); await sleep(1600);
    const r = await ev(async () => ({ decks: (await store.v2.toolDocs('decks')).length, frames: framesOf(cur).length, slides: (await store.v2.toolDocs('decks'))[0].slides.length }));
    if (!(r.decks === 1 && r.frames === 0 && r.slides === 4)) throw new Error(JSON.stringify(r)); return true; });
  await check('New deck from the list starts with the layouts (#96); Blank makes one empty slide', async () => {
    await p.click('#viewSwitch [data-tool-tab="slides"]'); await sleep(300); await p.click('#toolView .tvnew, #toolView .tvemptynew'); await sleep(700);
    if ((await ev(() => document.querySelectorAll('.dkstart .dklayoutb').length)) !== 5) throw new Error('no layout chooser');
    await p.click('.dkstart .dkl-blank'); await sleep(500);
    const r = await ev(() => ({ n: document.querySelectorAll('.dkslide').length, empty: !$('.dkcanvas.edit .dki') }));
    await shot('slides-new.png');
    if (!(r.n === 1 && r.empty)) throw new Error(JSON.stringify(r)); return true; });
  await check('Phone width: editor fits (no sideways page scroll)', async () => {
    await p.setViewport({ width: 390, height: 820 }); await sleep(300); await openDeck(); await shot('slides-phone.png');
    const r = await ev(() => ({ w: document.querySelector('#toolView').scrollWidth, iw: innerWidth }));
    await p.setViewport({ width: 1400, height: 860 });
    if (!(r.w <= r.iw + 2)) throw new Error(JSON.stringify(r)); return true; });
  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
