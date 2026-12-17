// Step 2.5: Send to Slides from a board group or a selection, links and backlinks ("In 1 deck").
// Usage: node test/send.js [appUrl] [shotDir]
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
  const sendBtn = () => ev(() => { const x = document.querySelector('.modal .mact .btn.pri'); x.click(); });

  await ev(() => {
    const bd = makeCard('board', curSpace, { title: 'Launch' }), B = bd.id;
    const g = makeCard('frame', B, { kind: 'group', title: 'Phase one', x: 100, y: 100, w: 700, h: 420, color: GROUP_COLORS[0] });
    window.__g = g.id; window.__a = makeCard('note', B, { x: 140, y: 170, w: 260, text: 'Research' }).id; window.__b = makeCard('note', B, { x: 460, y: 220, w: 260, text: 'Prototype' }).id;
    window.__c = makeCard('note', B, { x: 1000, y: 200, w: 260, text: 'Outside' }).id; save(); openBoard(B);
  }); await sleep(900);

  await check('A group’s ··· menu has Send to Slides', async () => { await ev(() => select(__g)); await sleep(200); await shot('send-toolbar.png'); await ev(() => document.querySelector(`.card[data-id="${__g}"] .ctb .tbmore`).click()); await sleep(200); const has = await ev(() => [...document.querySelectorAll('.ctbmenu .mitem')].some(x => /Send to Slides/.test(x.textContent))); await ev(() => { const m = document.querySelector('.ctbmenu'); if (m) (m.closest('.pop') || m).remove(); }); return has; });
  await check('Send: a new deck with one slide (title from the group), the two cards as items, a link each (+ the group)', async () => {
    await ev(() => (document.querySelector(`.card[data-id="${__g}"] .ctb .tbmore`).click(), [...document.querySelectorAll('.ctbmenu .mitem')].find(x => /Send to Slides/.test(x.textContent)).click())); await sleep(400); await shot('send-dialog.png');
    const dlg = await ev(() => ({ t: $('.modal h3').textContent, deck: $('.modal select').value, focus: document.activeElement.classList.contains('pri') }));
    await sendBtn(); await sleep(900);
    const r = await ev(async () => { const d = (await store.v2.toolDocs('decks'))[0], s = d.slides[0], [CW, CH] = [960, 540];
      return { n: (await store.v2.toolDocs('decks')).length, title: d.title, slides: d.slides.length, st: s.title, items: s.items.map(i => i.ref.part).sort().join(), inside: s.items.every(i => i.x >= 0 && i.y >= 0 && i.x + i.w <= CW && i.y + i.h <= CH),
        links: (await store.v2.links()).filter(l => l.to.doc === d.id).length, toast: $('#toast').innerText }; });
    const want = [await ev(() => __a), await ev(() => __b)].sort().join();
    if (!(dlg.t === 'Send to Slides' && dlg.deck === '' && dlg.focus && r.n === 1 && r.title === 'Launch — slides' && r.slides === 1 && r.st === 'Phase one' && r.items === want && r.inside && r.links === 3 && /as slide 1/.test(r.toast))) throw new Error(JSON.stringify({ dlg, r, want })); return true; });
  await check('A sent card shows “🎞 In 1 deck”; its menu opens the deck at that slide', async () => {
    await ev(() => { select(null); select(__a); }); await sleep(200);
    const chip = await ev(() => (document.querySelector(`.card[data-id="${__a}"] .ctb .blchip`) || {}).textContent);
    const none = await ev(() => { select(null); select(__c); return !document.querySelector(`.card[data-id="${__c}"] .ctb .blchip`); });
    await ev(() => { select(null); select(__a); }); await sleep(100);
    await ev(() => document.querySelector(`.card[data-id="${__a}"] .ctb .blchip`).click()); await sleep(200); await shot('send-backlinks.png');
    const item = await ev(() => document.querySelector('.blmenu .mitem').textContent);
    await ev(() => document.querySelector('.blmenu .mitem').click()); await sleep(800);
    const open = await ev(() => document.body.classList.contains('toolmode') && !!$('.dkcanvas.edit') && document.querySelectorAll('.dkslide').length === 1 && /Research/.test($('.dkcanvas.edit').innerText));
    if (!(chip === '🎞 In 1 deck' && none && item === 'Launch — slides — Phase one' && open)) throw new Error(JSON.stringify({ chip, none, item, open })); return true; });
  await check('Send a selection to the existing deck (chosen by default): a second slide at the end', async () => {
    await p.click('#viewSwitch [data-tool-tab="board"]'); await sleep(400);
    await ev(() => setMsel([__c, __b])); await sleep(200);
    await ev(() => { $('#mselbar .tbmore').click(); $('.ctbmenu .sendsl').click(); }); /* #93: in ··· */ await sleep(400);
    const pre = await ev(() => $('.modal select').value !== '');
    await ev(() => { const t = [...document.querySelectorAll('.modal input')].find(i => i.getAttribute('aria-label') === 'Slide title'); t.value = 'Next'; });
    await sendBtn(); await sleep(900);
    const r = await ev(async () => { const d = (await store.v2.toolDocs('decks'))[0]; return { n: (await store.v2.toolDocs('decks')).length, slides: d.slides.map(s => s.title + ':' + s.items.length).join() }; });
    if (!(pre && r.n === 1 && r.slides === 'Phase one:2,Next:2')) throw new Error(JSON.stringify({ pre, r })); return true; });
  await check('Edit a sent card on the board → both slides say Source changed', async () => {
    await ev(async () => { S.cards[__b].text = 'Prototype v2'; saveNow(); await saveChain; });
    await ev(() => openDeckAt((DK.deckId), 0)); await sleep(800);
    const r = await ev(() => [...document.querySelectorAll('.dkslide .dkdot.changed')].length);
    if (r !== 2) throw new Error(String(r)); return true; });
  await check('Detach the item on slide 2 and delete slide 1 → the backlinks follow (Prototype: none; Outside: still 1)', async () => {
    await ev(() => { DK.slide = 1; DK.sel = DK.deck.slides[1].items.find(i => i.ref.part === __b).id; drawDeck(); });
    await ev(() => [...document.querySelectorAll('.dkside button')].find(x => x.textContent === 'Detach').click()); await sleep(300);
    await ev(() => { DK.slide = 0; DK.sel = null; drawDeck(); }); await ev(() => [...document.querySelectorAll('.dkside button')].find(x => /Delete slide/.test(x.textContent)).click()); await sleep(900);
    await p.click('#viewSwitch [data-tool-tab="board"]'); await sleep(400);
    const r = await ev(() => ({ b: (BACKLINKS.get(__b) || []).length, a: (BACKLINKS.get(__a) || []).length, c: (BACKLINKS.get(__c) || []).length }));
    if (!(r.b === 0 && r.a === 0 && r.c === 1)) throw new Error(JSON.stringify(r)); return true; });
  await check('A deck in the Trash is not counted', async () => {
    await ev(async () => { const d = (await store.v2.toolDocs('decks'))[0]; await store.v2.deleteToolDoc('decks', d.id); await refreshBacklinks(); });
    return ev(() => !BACKLINKS.get(__c)); });
  await check('Send does not change the board (no undo step there; cards unchanged)', async () => {
    const before = await ev(() => JSON.stringify(S.cards));
    await ev(() => select(__g)); await ev(() => (document.querySelector(`.card[data-id="${__g}"] .ctb .tbmore`).click(), [...document.querySelectorAll('.ctbmenu .mitem')].find(x => /Send to Slides/.test(x.textContent)).click())); await sleep(300); await sendBtn(); await sleep(900);
    return ev(b => JSON.stringify(S.cards) === b, before); });
  await check('Move to… lists groups as groups (not “Slide 0”), and its options are readable', async () => {
    await ev(() => { select(null); select(__c); }); await sleep(200);
    const r = await ev(() => { document.querySelector(`.card[data-id="${__c}"] .ctb .tbmore`).click(); const s = document.querySelector('.ctbmenu select'); /* #91: Move to is in ··· */ const labels = [...s.querySelectorAll('optgroup')].map(g => g.label);
      const opt = [...s.options].find(o => o.value.startsWith('frame:')); const cs = getComputedStyle(opt); return { labels, text: opt.textContent, bg: cs.backgroundColor, fg: cs.color }; });
    if (!(r.labels.includes('Groups') && !r.labels.includes('Slides') && /^▣ Phase one/.test(r.text) && r.bg !== r.fg && r.bg !== 'rgb(255, 255, 255)')) throw new Error(JSON.stringify(r)); return true; });
  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
