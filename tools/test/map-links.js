// #29: an idea in a map links to a card, a board or a web address. The Link button and Alt+Shift+L, the popover (address,
// words, Open / Change / Remove), the icon and Alt+Shift+O, side peek and the way back, deleted cards, bad addresses, undo,
// fold, layouts, backup and import, fresh ids, Slides, old maps byte for byte, phone width.
// Usage: node test/map-links.js [appUrl] [shotDir]
const path = require('path'), fs = require('fs'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3]; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); localStorage.setItem('ideaspace.tourDone', '1'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof started !== 'undefined' && started && S && S.cards && store.tools, { timeout: 60000 }); await sleep(900);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ev = (f, ...a) => p.evaluate(f, ...a), must = (ok, info) => { if (!ok) throw new Error(JSON.stringify(info)); return true; };
  const shot = async n => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n) }); } };
  const chord = async code => { await p.keyboard.down('Alt'); await p.keyboard.down('Shift'); await p.keyboard.press(code); await p.keyboard.up('Shift'); await p.keyboard.up('Alt'); await sleep(350); };
  const openMap = async id => { await ev(async id => { await setTool('map'); toolDocOpen = id; await renderTool(); }, id); await sleep(600); };
  const pick = async id => { await ev(id => mpSelect(id), id); await sleep(200); };
  const link = id => ev(id => MP.doc.nodes[id].link, id);
  const pop = () => ev(() => { const e = document.querySelector('.mplinkpop'); return e && { t: e.textContent, btns: [...e.querySelectorAll('.btn')].map(x => x.textContent), opts: [...e.querySelectorAll('.mplopt')].map(x => x.textContent), bad: !!e.querySelector('.inp.bad') }; });
  const press = async t => { await ev(t => { [...document.querySelectorAll('.mplinkpop .btn')].find(x => x.textContent === t).click(); }, t); await sleep(350); };
  const clear = async () => { await ev(() => { const i = document.querySelector('.mplinkpop .inp'); i.value = ''; i.dispatchEvent(new Event('input')); }); };
  const saved = id => ev(async id => { if (MP.saveT) await mpSave(); return (await store.tools.toolDoc('maps', MP.doc.id)).nodes[id]; }, id);
  const boxes = () => ev(() => JSON.stringify([...document.querySelectorAll('.mpstage > .mpnode')].map(e => [e.dataset.id, e.style.left, e.style.top, e.style.width, e.style.height])));

  const view = async (w, hh) => { await ev(async () => { if (MP.saveT) await mpSave(); await saveNow(); }); await p.setViewport({ width: w, height: hh, hasTouch: w < 400, isMobile: w < 400 }); await sleep(500); // a change to or from a phone loads the page again
    await p.waitForFunction(() => typeof started !== 'undefined' && started && typeof S !== 'undefined' && S && S.cards && store.tools, { timeout: 60000 }); await sleep(700); };

  const ids = await ev(async () => {
    const bd = makeCard('board', firstSpace(), { title: 'Garden plan', x: 100, y: 100 });
    const n = makeCard('note', bd.id, { x: 200, y: 160, text: 'Tomatoes need sun' }), s = makeCard('shape', bd.id, { x: 700, y: 160, w: 200, h: 90, kind: 'rect', text: 'Watering shape' });
    const x = makeCard('note', bd.id, { x: 200, y: 460, text: 'Soon gone' }); await saveNow(); render();
    await store.tools.putToolDoc('maps', { id: 'mapA', title: 'Season', spaceId: null, tags: [], kind: 'mind', direction: 'right', rootId: 'r',
      nodes: { r: { text: 'Season' }, a: { text: 'Spring' }, b: { text: 'Summer' }, c: { text: 'Seeds' }, d: { text: 'Autumn' } }, edges: [{ id: 'e1', from: 'r', to: 'a' }, { id: 'e2', from: 'r', to: 'b' }, { id: 'e3', from: 'a', to: 'c' }, { id: 'e4', from: 'r', to: 'd' }] });
    return { board: bd.id, note: n.id, shape: s.id, gone: x.id };
  });

  await check('#134: a short idea stays on one line (its box is never narrower than its words)', async () => p.evaluate(() => {
    const words = ['Season', 'Summer', 'Budget', 'Research', 'Marketing', 'Plan B', 'Holiday ideas', 'Questions', 'Winter trip', 'Chapter one', 'Illustration', 'Mornings'], bad = [];
    for (const w of words) for (let n = 1; n <= w.length; n++) for (const root of [true, false]) { const t = w.slice(0, n).trim(), b = mpBox({ text: t }, root); if (b.lines.length !== 1) bad.push(b.lines.join('/')); }
    if (bad.length) throw new Error(bad.slice(0, 6).join(' | ')); return true; }));
  await check('A map without links is saved exactly as it was, and shows no link icon', async () => {
    const r = await ev(async () => { const raw = await store.tools.toolDoc('maps', 'mapA'), { rev, updatedAt, createdAt, ...one } = raw; const two = await store.tools.putToolDoc('maps', raw); const { rev: r2, updatedAt: u2, createdAt: c2, ...rest } = two;
      return { same: JSON.stringify(one) === JSON.stringify(rest), any: JSON.stringify(two).includes('"link"') }; });
    await openMap('mapA'); return must(r.same && !r.any && await ev(() => !document.querySelector('.mplk')), r); });
  const before = await boxes();
  await check('The Link button on a selected idea opens a box; an address without https:// is completed and saved', async () => {
    await pick('a'); await ev(() => $('.mpnbar .mplkb').click()); await sleep(350);
    const focused = await ev(() => document.activeElement.closest('.mplinkpop') && document.activeElement.tagName);
    await p.keyboard.type('example.com/guide'); await sleep(150); const o = await pop(); await shot('links-type.png'); await p.keyboard.press('Enter'); await sleep(400);
    const l = await link('a'), s = await saved('a'); return must(focused === 'INPUT' && /Web address/.test(o.opts[0]) && l && l.url === 'https://example.com/guide' && JSON.stringify(s.link) === JSON.stringify(l) && !(await pop()), { focused, o, l, s }); });
  await check('The icon is a safe new-tab link that says where it goes, and no idea moved or changed size', async () => {
    const r = await ev(() => { const a = document.querySelector('.mpnode[data-id=a] .mplk'); return { tag: a.tagName, href: a.href, target: a.target, rel: a.rel, tip: a.title, aria: a.getAttribute('aria-label'), node: a.parentElement.getAttribute('aria-label') }; });
    const now = await boxes(); return must(r.tag === 'A' && r.href === 'https://example.com/guide' && r.target === '_blank' && /noopener/.test(r.rel) && /noreferrer/.test(r.rel) && /example\.com/.test(r.tip) && /example\.com in a new tab/.test(r.aria) && /link: example\.com/.test(r.node) && now === before, { r, now, before }); });
  await check('Alt+Shift+L finds a card by its words; the arrows and Enter pick it', async () => {
    await pick('b'); await chord('KeyL'); await p.keyboard.type('sun tomatoes'); await sleep(200); const o = await pop(); await p.keyboard.press('Enter'); await sleep(400);
    const l = await link('b'), f = await ev(() => document.activeElement.dataset.id); return must(o.opts.length === 1 && /Garden plan/.test(o.opts[0]) && l.card === ids.note && l.board === ids.board && l.title === 'Tomatoes need sun' && f === 'b', { o, l, f }); });
  await check('A board can be picked too, and words that match nothing say so', async () => {
    await pick('c'); await chord('KeyL'); await p.keyboard.type('zzqqxx'); await sleep(200); const none = await pop(); await clear(); await p.keyboard.type('garden'); await sleep(200);
    const o = await pop(); await p.keyboard.press('Enter'); await sleep(350); const l = await link('c');
    return must(/No card or board has these words/.test(none.t) && l && l.card === ids.board, { none, o, l }); });
  await check('javascript: and other schemes are refused with the page’s words; nothing is saved', async () => {
    await pick('d'); const out = [];
    for (const v of ['javascript:alert(1)', 'data:text/html,x', 'ftp://example.com', ' JaVaScRiPt:alert(1)', 'https://']) { await chord('KeyL'); await p.keyboard.type(v); await sleep(120); const o = await pop(); await p.keyboard.press('Enter'); await sleep(200); out.push([v, o.bad, /can’t be used/.test(o.t), await link('d')]); await p.keyboard.press('Escape'); await sleep(250); }
    return must(out.every(x => x[1] && x[2] && !x[3]), out); });
  await check('A mail address becomes a mailto link', async () => {
    await pick('d'); await chord('KeyL'); await p.keyboard.type('hello@example.com'); await p.keyboard.press('Enter'); await sleep(350);
    const r = await ev(() => { const a = document.querySelector('.mpnode[data-id=d] .mplk'); return { l: MP.doc.nodes.d.link, href: a.href, target: a.target, aria: a.getAttribute('aria-label') }; }); const s = await saved('d');
    return must(r.l.url === 'mailto:hello@example.com' && r.href === r.l.url && !r.target && /Write to/.test(r.aria) && s.link.url === r.l.url, { r, s }); });
  await check('Undo and redo cover adding, changing and removing a link', async () => {
    await pick('d'); await chord('KeyL'); const o = await pop(); await press('Change'); await clear(); await p.keyboard.type('https://example.org/'); await p.keyboard.press('Enter'); await sleep(300); const changed = await link('d');
    await chord('KeyL'); await press('Remove'); const gone = await link('d'); const h2 = async w => { await ev(w => mpHistory(w), w); await sleep(150); return (await link('d') || {}).url; };
    const seq = [await h2('undo'), await h2('undo'), await h2('undo'), await h2('redo'), await h2('redo'), await h2('redo')];
    return must(o.btns.join() === 'Open,Change,Remove' && changed.url === 'https://example.org/' && !gone && seq.join() === 'https://example.org/,mailto:hello@example.com,,mailto:hello@example.com,https://example.org/,', { o, changed, gone, seq }); });
  await shot('links-map.png');
  await check('The icon opens a card in the side peek beside the map; an edit shows; Esc comes back to the idea', async () => {
    await ev(() => document.querySelector('.mpnode[data-id=b] .mplk').click()); await sleep(800);
    const r = await ev(() => { const k = $('#peek').getBoundingClientRect(), t = $('#toolView').getBoundingClientRect(); return { title: $('#peek').textContent, h: k.height, clear: t.right <= k.left + 1, tool, map: !!document.querySelector('.mpstage') }; }); await shot('links-peek.png');
    await ev(() => { const t = $('#peek textarea'); t.value = 'Tomatoes need shade'; t.dispatchEvent(new Event('input')); }); await p.keyboard.press('Escape'); await sleep(700);
    const a = await ev(() => ({ peek: !!$('#peek'), tip: document.querySelector('.mpnode[data-id=b] .mplk').title, focus: document.activeElement.dataset.id, open: toolDocOpen }));
    return must(r.h > 300 && r.clear && r.tool === 'map' && r.map && /Show on its board/.test(r.title) && !a.peek && /Tomatoes need shade/.test(a.tip) && a.focus === 'b' && a.open === 'mapA', { r, a }); });
  await check('Alt+Shift+O opens the link; “Show on its board” goes there, and “Back to the map” returns to the idea', async () => {
    await pick('b'); await chord('KeyO'); await sleep(500); await ev(() => [...document.querySelectorAll('#peek .btn')].find(x => /Show on its board/.test(x.textContent)).click()); await sleep(1200);
    const on = await ev(() => ({ tool, cur, selected, toast: $('#toast').textContent })); await ev(() => $('#toast button').click()); await sleep(1200);
    const back = await ev(() => ({ tool, open: toolDocOpen, sel: MP.sel })); return must(on.tool === 'board' && on.cur === ids.board && on.selected === ids.note && /Back to the map/.test(on.toast) && back.tool === 'map' && back.open === 'mapA' && back.sel === 'b', { on, back }); });
  await check('A shape (not for the peek) opens on its board; a board’s peek opens that board', async () => {
    await ev(id => mpLinkSet('d', { card: id, title: 'Watering shape' }), ids.shape); await ev(() => mpLinkOpen('d')); await sleep(1100); const r = await ev(() => ({ tool, cur, selected })); await openMap('mapA');
    await ev(() => mpLinkOpen('c')); await sleep(600); await ev(() => [...document.querySelectorAll('#peek .btn')].find(x => /Open board/.test(x.textContent)).click()); await sleep(1000); const r2 = await ev(() => ({ tool, cur })); await openMap('mapA');
    return must(r.tool === 'board' && r.selected === ids.shape && r2.tool === 'board' && r2.cur === ids.board, { r, r2 }); });
  await check('A card in the Trash: “This card was deleted”, with Remove link; restored, it works again; erased, it says so', async () => {
    await ev(id => { mpLinkSet('d', { card: id, title: 'Soon gone' }); S.cards[id].trashed = Date.now(); drawMap(); }, ids.gone); const icon = await ev(() => { const e = document.querySelector('.mpnode[data-id=d] .mplk'); return [e.className, e.getAttribute('aria-label')]; });
    await ev(() => document.querySelector('.mpnode[data-id=d] .mplk').click()); await sleep(400); const o = await pop(); await shot('links-gone.png'); await p.keyboard.press('Escape'); await sleep(250);
    const back = await ev(id => { delete S.cards[id].trashed; return mpLinkInfo(MP.doc.nodes.d).kind; }, ids.gone), erased = await ev(id => { const c = S.cards[id]; delete S.cards[id]; const r = mpLinkInfo(MP.doc.nodes.d); drawMap(); S.cards[id] = c; c.trashed = 1; return r; }, ids.gone);
    await ev(() => { drawMap(); document.querySelector('.mpnode[data-id=d] .mplk').click(); }); await sleep(350); await press('Remove link'); const l = await link('d');
    return must(/gone/.test(icon[0]) && /deleted/.test(icon[1]) && /This card was deleted/.test(o.t) && o.btns.includes('Remove link') && !o.btns.includes('Open') && back === 'card' && erased.kind === 'gone' && /can’t be found/.test(erased.head) && !l, { icon, o, back, erased, l }); });
  await check('Links stay through fold, every layout and flow; in a flow the icon sits at the other end from the arrows', async () => {
    const want = await ev(() => JSON.stringify([MP.doc.nodes.a.link, MP.doc.nodes.b.link, MP.doc.nodes.c.link])), got = [];
    for (const d of ['down', 'radial', 'right']) got.push(await ev(d => { mpChange(() => { MP.doc.direction = d; }); return [document.querySelectorAll('.mplk').length, JSON.stringify([MP.doc.nodes.a.link, MP.doc.nodes.b.link, MP.doc.nodes.c.link])]; }, d));
    await ev(() => mpFold('a')); const folded = await ev(() => document.querySelectorAll('.mplk').length); await ev(() => mpFold('a'));
    const end = await ev(() => { mpChange(() => { MP.doc.kind = 'flow'; }); const e = document.querySelector('.mpnode[data-id=a] .mplk').getBoundingClientRect(), n = document.querySelector('.mpnode[data-id=a]').getBoundingClientRect(); mpHistory('undo'); return Math.abs(e.left + e.width / 2 - n.right) < 3; });
    return must(got.every(g => g[0] === 3 && g[1] === want) && folded === 2 && end, { want, got, folded, end }); });
  await check('Slides get the same picture with and without the link', async () => {
    const r = await ev(() => { const a = mpSnapshot(MP.doc, 'r'), d = structuredClone(MP.doc); for (const n of Object.values(d.nodes)) delete n.link; return [JSON.stringify(a) === JSON.stringify(mpSnapshot(d, 'r')), !mpSnapshotEl(a.content, a.w, a.h).querySelector('.mplk')]; }); return must(r.every(Boolean), r); });
  await check('Bad shapes from a file are dropped, and the ideas stay', async () => {
    const r = await ev(async () => { const bad = [{ url: 'javascript:alert(1)' }, { url: 'data:text/html,x', card: 'x' }, { card: '<img>' }, { card: 5 }, 'https://example.com', ['a'], null, 7, { url: { toString: 'x' } }, { title: 'x' }], nodes = {}; bad.forEach((l, i) => { nodes['n' + i] = { text: 'n' + i, link: l }; });
      nodes.ok = { text: 'ok', link: { card: '__proto__', title: 'x'.repeat(900), extra: 1 } }; nodes.miss = { text: 'm', link: { card: 'constructor' } };
      const d = await store.tools.putToolDoc('maps', { id: 'mapBad', title: 'Bad', nodes, edges: [] }); return { n: Object.keys(d.nodes).length, left: bad.map((_, i) => d.nodes['n' + i].link).filter(Boolean), ok: d.nodes.ok.link }; });
    await openMap('mapBad'); const icons = await ev(() => [...document.querySelectorAll('.mplk')].map(e => e.className)); await openMap('mapA');
    return must(r.n === 12 && !r.left.length && r.ok.title.length === 200 && !r.ok.extra && icons.length === 2 && icons.every(c => /gone/.test(c)), { r, icons }); });
  await check('A backup keeps the links, and restoring it brings them back', async () => {
    const r = await ev(async () => { if (MP.saveT) await mpSave(); const f = JSON.parse(JSON.stringify(await fullBackupData())), m = f.tools.maps.find(x => x.id === 'mapA'); await store.tools.deleteToolDoc('maps', 'mapA', { forever: true }); await restoreTools(f.tools); const d = await store.tools.toolDoc('maps', 'mapA'); return [m.nodes.a.link, d.nodes.a.link, m.nodes.b.link, d.nodes.b.link]; });
    return must(r[0].url === 'https://example.com/guide' && JSON.stringify(r[0]) === JSON.stringify(r[1]) && r[2].card === ids.note && JSON.stringify(r[2]) === JSON.stringify(r[3]), r); });
  await check('An “everything” file added beside your boards: links follow cards that got fresh ids, others are kept', async () => {
    const r = await ev(async ids => { const file = JSON.parse(JSON.stringify(await setPayloadFull({ type: 'all' }))), m = file.tools.maps.find(x => x.id === 'mapA'); m.id = 'mapNew'; m.nodes.c.link = { card: 'nothere', title: 'Lost' };
      const data = parseAnyFile(JSON.stringify(file), 'x').data; await placeOpened(data, 'new', firstSpace(), 'x', null); await new Promise(r => setTimeout(r, 400));
      const d = await store.tools.toolDoc('maps', 'mapNew'), l = d.nodes.b.link, c = S.cards[l.card], old = (await store.tools.toolDoc('maps', 'mapA')).nodes.b.link; return { l, text: c && c.text, sameBoard: c && c.board === l.board, lost: d.nodes.c.link, url: d.nodes.a.link, old: old.card === ids.note }; }, ids);
    return must(r.l.card !== ids.note && r.text === 'Tomatoes need shade' && r.sameBoard && r.lost.card === 'nothere' && r.url.url === 'https://example.com/guide' && r.old, r); });
  await check('Phone width: the icon can be pressed on 44 px or more at any zoom, the popover fits, and nothing scrolls sideways', async () => {
    await view(390, 844); await ev(() => { document.querySelectorAll('.modal-bg').forEach(m => m.remove()); MP.fitted = false; }); await openMap('mapA');
    const out = []; for (const z of [0.5, 1]) out.push(await ev(z => { mpZoom(z); const e = document.querySelector('.mpnode[data-id=b] .mplk'); e.scrollIntoView({ block: 'center', inline: 'center' }); const r = e.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2), n = document.querySelector('.mpnode[data-id=b]'); return { w: Math.round(r.width), h: Math.round(r.height), hit: !!hit && e.contains(hit), nw: n.style.width }; }, z));
    await pick('b'); await shot('links-phone.png'); await ev(() => $('.mpnbar .mplkb').click()); await sleep(400); await press('Change'); await sleep(200);
    const f = await ev(() => { const r = document.querySelector('.mplinkpop').getBoundingClientRect(); return { l: r.left, r: r.right, b: r.bottom, vw: innerWidth, vh: innerHeight, side: document.documentElement.scrollWidth, small: [...document.querySelectorAll('.mplinkpop .btn, .mplopt')].filter(x => x.getBoundingClientRect().height < 44).length }; }); await shot('links-phone-pop.png');
    return must(out.every(o => o.w >= 44 && o.h >= 44 && o.hit) && f.l >= 0 && f.r <= f.vw && f.b <= f.vh && f.side <= f.vw && !f.small, { out, f }); });
  if (SHOTS) for (const [w, hh] of [[1300, 860], [390, 844]]) for (const dark of [true, false]) { // pictures to look at
    await view(w, hh); await ev(d => { document.querySelectorAll('.pop').forEach(x => x.remove()); toggleTheme(d); MP.fitted = false; }, dark); await openMap('mapA'); await pick('b'); await sleep(400);
    await shot(`look-${w}-${dark ? 'dark' : 'light'}.png`); await ev(() => $('.mpnbar .mplkb').click()); await sleep(400); await press('Change'); await p.keyboard.type('garden'); await sleep(350); await shot(`look-${w}-${dark ? 'dark' : 'light'}-pop.png`);
  }
  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
