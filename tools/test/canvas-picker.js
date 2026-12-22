// #122: the canvas background picker (docs/VISION.md 6c) on Board, Map, Page and Slides: ten swatches + Custom, six
// textures, per board with Undo, workspace default, readable ink when the board and the theme differ, picture export,
// Present, print, minimap, keyboard, bad values in imported files, phone sheet. Usage: node test/canvas-picker.js [appUrl] [shotDir]
const path = require('path'), fs = require('fs'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3];
const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
const must = (ok, info) => { if (!ok) throw new Error(typeof info === 'string' ? info : JSON.stringify(info)); return true; };
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(60000); p.setDefaultNavigationTimeout(90000);
  await p.setRequestInterception(true); p.on('request', r => /^(http:\/\/localhost|data:|blob:)/.test(r.url()) ? r.continue() : r.abort());
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.previews', 'off'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  const ready = async () => { await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards && typeof store !== 'undefined' && store.tools, { timeout: 60000 }); await sleep(1300); };
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await ready();
  const ev = (f, ...a) => p.evaluate(f, ...a);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const shot = async n => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n) }); } };
  const pick = async t => { await ev(t => [...document.querySelectorAll('.bgcol')].find(b => b.title === t).click(), t); await sleep(200); };
  const tex = async t => { await ev(t => document.querySelector(`.bgsw[data-pat=${t}]`).click(), t); await sleep(200); };
  const closeAll = () => ev(() => document.querySelectorAll('.pop').forEach(x => x.remove())).then(() => sleep(350));
  const settle = () => ev(async () => { await saveNow(); await saveChain; });
  await ev(() => { // contrast of a colour against another (any CSS colour the browser gives back)
    const px = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const rgb = c => { px.clearRect(0, 0, 1, 1); px.fillStyle = c; px.fillRect(0, 0, 1, 1); return [...px.getImageData(0, 0, 1, 1).data].slice(0, 3); };
    const lum = c => { const v = rgb(c).map(x => x / 255).map(x => x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
    window.__lum = lum; window.__cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }; });
  await ev(async () => {
    const e = makeCard('board', cur, { title: 'Empty one' }), bd = makeCard('board', cur, { title: 'Canvas test' }); save(); window.__e = e.id; window.__bd = bd.id; window.__home = cur;
    openBoard(bd.id); await new Promise(r => setTimeout(r, 300)); const mk = (t, o) => makeCard(t, bd.id, o);
    const a = mk('note', { x: 160, y: 120, w: 220, title: 'Alpha', text: 'first' }), c = mk('note', { x: 560, y: 120, w: 220, title: 'Beta', text: 'second' }); addConn(a.id, c.id, { label: 'leads to' });
    mk('shape', { x: 160, y: 330, w: 240, h: 60, kind: 'text', text: 'On the canvas', stroke: '#1e1e1e' }); mk('shape', { x: 160, y: 430, w: 180, h: 90, kind: 'rect', text: 'Box', stroke: '#1e1e1e' });
    mk('frame', { x: 460, y: 360, w: 300, h: 200, title: 'Frame title', kind: '' }); save(); render(); });
  await settle();

  await check('A board nobody changed looks as before: dots on the theme’s own colour, and nothing is stored', async () => {
    const r = await ev(() => ({ bg: getComputedStyle($('#main')).backgroundColor, pat: canvas().dataset.pat, own: JSON.stringify((S.boardBg || {})[cur] || null), def: S.bgDefault || null, ink: $('#main').dataset.ink || '', set: canvasBgOf(cur).set }));
    return must(r.bg === 'rgb(20, 17, 15)' && r.pat === 'dots' && r.own === 'null' && !r.def && !r.ink && r.set === false, r); });
  await check('The button is above Select; the panel has ten round swatches, Custom, six textures, both buttons and the theme', async () => {
    await p.click('#bgTool'); await sleep(400); await shot('picker-dark.png');
    const r = await ev(() => { const t = [...document.querySelectorAll('#tools .tool')].map(x => x.id), q = document.querySelector('.bgpick'), cols = [...q.querySelectorAll('.bgcol')];
      return { above: t.indexOf('bgTool') < t.indexOf('selectTool'), cols: cols.map(x => x.title).join(), round: cols.every(x => getComputedStyle(x).borderRadius === '50%'), tex: [...q.querySelectorAll('.bgsw')].map(x => x.textContent).join(), foot: [...q.querySelectorAll('.bgfoot .pbtn')].map(x => x.textContent).join(), theme: [...q.querySelectorAll('.bgtheme .pbtn')].map(x => x.textContent).join(), head: q.querySelector('.bghead b').textContent }; });
    return must(r.above && r.cols === 'Ink,Walnut,Midnight,Forest,Plum,Custom colour,Paper,Cream,Sand,Sage,Sky' && r.round && r.tex === 'Dots,Grid,Lines,Plain,Paper,Grain' && r.foot === 'Use for all boards,Reset board' && r.theme === 'Dark,Light' && r.head === 'Canvas', r); });
  await check('Picking a swatch: orange ring on it alone, every texture drawn in that colour; the pair is saved on this board only', async () => {
    await pick('Sage'); await tex('grid'); await settle(); await shot('picker-sage-in-dark.png');
    const r = await ev(() => { const on = [...document.querySelectorAll('.bgcol.on')], orange = [...document.querySelectorAll('.bgpick button')].filter(x => /241, 90, 36/.test(getComputedStyle(x).boxShadow)).map(x => x.title);
      return { on: on.map(x => x.title).join(), orange: orange.join(), tiles: [...document.querySelectorAll('.bgsw')].every(t => getComputedStyle(t).backgroundColor === 'rgb(227, 232, 220)'), s: S.boardBg[cur], other: S.boardBg[__e] || null, first: document.querySelector('.bgcol').title, focus: document.activeElement.dataset.pat }; });
    return must(r.on === 'Sage' && r.orange === 'Sage' && r.tiles && r.s.colour === '#E3E8DC' && r.s.pat === 'grid' && r.s.tone === 'light' && !r.other && r.first === 'Paper' && r.focus === 'grid', r); });
  await check('Texture marks come from the colour: darker on a light one, lighter on a dark one', async () => {
    const f = () => ev(() => { const m = $('#main'), d = h('i', { style: 'color:var(--pc)' }); m.append(d); const c = getComputedStyle(d).color; d.remove(); return [__lum(c), __lum(getComputedStyle(m).backgroundColor)]; });
    const l = await f(); await pick('Plum'); const d = await f(); await pick('Sage'); return must(l[0] < l[1] && d[0] > d[1], { l, d }); });
  await check('Each choice is one Undo, Redo brings it back, and the open panel follows', async () => {
    await settle(); await pick('Sky'); await settle(); const a = await ev(() => canvasBgOf(cur).colour);
    await ev(() => undo()); await sleep(500); const u = await ev(() => [canvasBgOf(cur).colour, canvasBgOf(cur).pat, (document.querySelector('.bgcol.on') || {}).title, getComputedStyle($('#main')).backgroundColor]);
    await ev(() => redo()); await sleep(500); const r = await ev(() => canvasBgOf(cur).colour); await ev(() => undo()); await sleep(400);
    return must(a === '#E1E8EE' && u.join() === '#E3E8DC,grid,Sage,rgb(227, 232, 220)'.replace(/, /g, ', ') && r === '#E1E8EE', { a, u, r }); });
  // what is drawn straight on the canvas must read on every colour, in both themes
  const readable = () => ev(async () => {
    const bad = [], bg = () => getComputedStyle($('#main')).backgroundColor, t = (n, c, min) => { const v = __cr(c, bg()); if (v < min) bad.push(n + ' ' + v.toFixed(2)); };
    const cs = s => getComputedStyle(canvas().querySelector(s));
    t('text', cs('.card.shape[data-kind=text] textarea').color, 4.5); t('box text', cs('.card.shape:not([data-kind=text]) textarea').color, 4.5); t('box line', cs('.card.shape .shp [stroke]').stroke, 3);
    t('frame title', cs('.card.frame .ftitle input').color, 4.5); t('connection', cs('.conn .ln').stroke, 3);
    const lb = cs('.clabel'); if (__cr(lb.color, lb.backgroundColor) < 4.5) bad.push('line label');
    const back = cur, keep = S.boardBg[__e]; S.boardBg[__e] = S.boardBg[cur]; openBoard(__e); await new Promise(r => setTimeout(r, 150));
    t('empty title', cs('.hint h2').color, 4.5); t('empty text', cs('.hint p').color, 4.5); const btn = cs('.hintadd'); if (__cr(btn.color, btn.backgroundColor) < 4.5 || __cr(btn.backgroundColor, bg()) < 3) bad.push('empty button');
    if (keep) S.boardBg[__e] = keep; else delete S.boardBg[__e]; openBoard(back); await new Promise(r => setTimeout(r, 150)); return bad; });
  await check('All ten colours stay readable in both themes: text, shapes, lines, labels, frame titles, the empty board', async () => {
    await closeAll(); const bad = [];
    for (const dark of [true, false]) for (const [name, colour, tone] of await ev(() => Object.entries(BG_COLOURS).flatMap(([t, l]) => l.map(([n, c]) => [n, c, t])))) {
      await ev((dark, colour, tone) => { toggleTheme(dark); S.boardBg[cur] = { pat: 'dots', tone, colour }; applyCanvasBg(); drawConns(); }, dark, colour, tone);
      const r = await readable(); if (r.length) bad.push(`${name} in ${dark ? 'dark' : 'light'}: ${r.join(', ')}`); }
    return must(!bad.length, bad.join(' | ')); });
  await check('A dark board stays dark when the app turns light (the picker’s own theme buttons), with light ink', async () => {
    await ev(() => { toggleTheme(true); S.boardBg[cur] = { pat: 'dots', tone: 'dark', colour: '#0F1A16' }; save(); applyCanvasBg(); }); await p.click('#bgTool'); await sleep(400);
    await ev(() => [...document.querySelectorAll('.bgtheme .pbtn')].find(x => x.textContent === 'Light').click()); await sleep(1200); await shot('picker-forest-in-light.png');
    const r = await ev(() => ({ dark: document.body.classList.contains('dark'), bg: getComputedStyle($('#main')).backgroundColor, ink: $('#main').dataset.ink, on: document.querySelector('.bgtheme .pbtn.on').textContent, focus: document.activeElement.textContent, pops: document.querySelectorAll('.pop').length }));
    await closeAll(); return must(!r.dark && r.bg === 'rgb(15, 26, 22)' && r.ink === 'dark' && r.on === 'Light' && r.focus === 'Light' && r.pops === 1, r); });
  await check('Custom: only #rgb / #rrggbb is taken; an unsuitable colour shows a hint, is still allowed, and its ink adapts', async () => {
    await ev(() => toggleTheme(true)); await p.click('#bgTool'); await sleep(400); await ev(() => document.querySelector('.bgcol.custom').click()); await sleep(150);
    const type = async t => { const x = await p.$('.bghex'); await x.click({ clickCount: 3 }); await p.keyboard.type(t); await sleep(60); };
    const seen = []; for (const t of ['red', '#12', '#12345', 'url(x)', '#12345g']) { await type(t); await p.keyboard.press('Enter'); await sleep(80); seen.push(await ev(() => S.boardBg[cur].colour + '|' + document.querySelector('.bghex').getAttribute('aria-invalid') + '|' + !!document.querySelector('.bghint').textContent)); }
    await type('#ddd'); const hint = await ev(() => document.querySelector('.bghint').textContent); await p.keyboard.press('Enter'); await sleep(200); await shot('picker-custom.png');
    const r = await ev(() => ({ c: S.boardBg[cur].colour, on: document.querySelector('.bgcol.on').title, bg: getComputedStyle($('#main')).backgroundColor, ink: $('#main').dataset.ink, still: document.querySelector('.bghint').textContent, focus: document.activeElement.className })); const bad = await readable(); await closeAll();
    return must(seen.every(s => s === '#0F1A16|true|true') && /Low contrast/.test(hint) && r.c === '#DDDDDD' && r.on === 'Custom colour' && r.bg === 'rgb(221, 221, 221)' && r.ink === 'light' && /Low contrast/.test(r.still) && /bghex/.test(r.focus) && !bad.length, { seen, hint, r, bad }); });
  await check('Keyboard: one swatch in the Tab order, arrows / Home / End walk them, Enter picks and keeps the focus, Esc returns to the button', async () => {
    await ev(() => { S.boardBg[cur] = { pat: 'dots', tone: 'dark', colour: '#14110F' }; save(); applyCanvasBg(); $('#bgTool').focus(); }); await p.keyboard.press('Enter'); await sleep(400);
    const at = () => ev(() => document.activeElement.title), k = async x => { await p.keyboard.press(x); return at(); }; const w = [await at(), await k('ArrowRight'), await k('ArrowDown'), await k('ArrowUp'), await k('End'), await k('ArrowRight'), await k('ArrowLeft'), await k('Home'), await k('ArrowRight')];
    const stops = await ev(() => document.querySelectorAll('.bgcol[tabindex="0"]').length + ',' + document.querySelectorAll('.bgsw[tabindex="0"]').length), names = await ev(() => [...document.querySelectorAll('.bgpick button')].every(x => (x.getAttribute('aria-label') || x.textContent).trim()));
    await p.keyboard.press('Enter'); await sleep(250); const f = await at(), c = await ev(() => canvasBgOf(cur).colour); await p.keyboard.press('Tab'); await p.keyboard.press('ArrowRight'); const t = await at(); await p.keyboard.press('Enter'); await sleep(250); const pat = await ev(() => canvasBgOf(cur).pat + document.activeElement.title);
    await p.keyboard.press('Escape'); await sleep(400); const end = await ev(() => document.activeElement.id + document.querySelectorAll('.pop').length);
    return must(w.join() === 'Ink,Walnut,Cream,Walnut,Sky,Ink,Sky,Ink,Walnut' && stops === '1,1' && names && f === 'Walnut' && c === '#2A231C' && t === 'Grid' && pat === 'gridGrid' && end === 'bgTool0', { w, stops, names, f, c, t, pat, end }); });
  await check('“Use for all boards” sets the workspace default (Undo takes it back); “Reset board” goes back to it; a board’s own choice wins', async () => {
    await p.click('#bgTool'); await sleep(400); await pick('Midnight'); await settle(); await ev(() => document.querySelector('.bgfoot .pbtn').click()); await sleep(250); await settle();
    const lab = await ev(() => document.querySelector('.bgfoot .pbtn').textContent.trim()), other = await ev(() => JSON.stringify([canvasBgOf(__e).colour, canvasBgOf(__e).pat, canvasBgOf(__e).own]));
    await pick('Sand'); await settle(); const own = await ev(() => canvasBgOf(cur).colour + canvasBgOf(__e).colour); await ev(() => document.querySelector('.bgreset').click()); await sleep(250); await settle(); const back = await ev(() => [canvasBgOf(cur).colour, canvasBgOf(cur).own, document.querySelector('.bgreset').disabled].join());
    await ev(async () => { await undo(); await undo(); await undo(); }); await sleep(500); const un = await ev(() => JSON.stringify(S.bgDefault || null)); await ev(async () => { await redo(); }); await sleep(400); const re = await ev(() => S.bgDefault && S.bgDefault.colour); await closeAll();
    return must(lab === 'Used for all boards' && other === '["#10151C","grid",false]' && own === '#E6DAC3#10151C' && back === '#10151C,false,true' && un === 'null' && re === '#10151C', { lab, other, own, back, un, re }); });
  await check('Survives a reload; a board file keeps the pair, and bad values in a file or a backup are ignored', async () => {
    await ev(() => { delete S.bgDefault; S.boardBg[__bd] = { pat: 'paper', tone: 'light', colour: '#E1E8EE' }; save(); }); await settle(); const ids = await ev(() => [__bd, __e]); await sleep(300);
    const r = await ev(ids => { const f = boardFilePayload(ids[0]), ok = parseBoardFile(JSON.stringify(f)).data.bg[ids[0]];
      f.view.bg[ids[0]] = { pat: 'url(//x)', tone: 'x', colour: 'red;background:url(//x)', color: 'constructor', more: 1 }; const bad = parseBoardFile(JSON.stringify(f)).data.bg[ids[0]];
      const keep = S.boardBg[ids[0]]; S.boardBg[ids[0]] = { pat: '"]x', tone: [], colour: { a: 1 }, color: '__proto__' }; S.bgDefault = 'no'; applyCanvasBg(); const c = canvasBgOf(ids[0]), shown = [canvas().dataset.pat, getComputedStyle($('#main')).backgroundColor].join(' '); S.boardBg[ids[0]] = keep; delete S.bgDefault; applyCanvasBg();
      return { ok: JSON.stringify(ok), bad: JSON.stringify(bad), c: [c.pat, c.colour, c.own], shown }; }, ids);
    await p.reload({ waitUntil: 'load' }); await ready(); const after = await ev(id => { window.__bd = id[0]; window.__e = id[1]; openBoard(id[0]); const c = canvasBgOf(id[0]); return [c.pat, c.colour, getComputedStyle($('#main')).backgroundColor].join(' '); }, ids);
    return must(r.ok === '{"pat":"paper","tone":"light","colour":"#E1E8EE"}' && r.bad === '{}' && r.c.join() === 'dots,#14110F,false' && r.shown === 'dots rgb(20, 17, 15)' && after === 'paper #E1E8EE rgb(225, 232, 238)', { r, after }); });
  const pixel = () => ev(async () => { const r = await renderBoard(1), g = r.canvas.getContext('2d'), d = g.getImageData(0, 0, r.canvas.width, r.canvas.height).data, n = {}; for (let i = 0; i < d.length; i += 4) { const k = d[i] + ',' + d[i + 1] + ',' + d[i + 2]; n[k] = (n[k] || 0) + 1; } return Object.entries(n).sort((a, b) => b[1] - a[1])[0][0]; });
  await check('PNG / SVG export: an untouched board as before, a picked colour with its texture and readable ink', async () => {
    await ev(() => { toggleTheme(true); S.boardBg[cur] = {}; applyCanvasBg(); }); const plain = await pixel();
    await ev(() => { S.boardBg[cur] = { pat: 'grid', tone: 'dark', colour: '#0F1A16' }; applyCanvasBg(); }); const dark = await pixel(), svg = await ev(async () => { const s = (await boardSvg()).svg; const a = new DOMParser().parseFromString(s, 'image/svg+xml').querySelector('foreignObject > *'); return [a.getAttribute('data-ink'), /linear-gradient/.test(a.getAttribute('style')), /url\(/.test(a.getAttribute('style'))].join(); });
    if (SHOTS) { const u = await ev(async () => (await renderBoard(1)).canvas.toDataURL('image/png')); fs.writeFileSync(path.join(SHOTS, 'export-forest.png'), Buffer.from(u.split(',')[1], 'base64')); }
    return must(plain === '244,242,238' && dark === '15,26,22' && svg === 'dark,true,false', { plain, dark, svg }); });
  await check('Present and print show the picked background with readable ink; an untouched board presents as before', async () => {
    const go = () => ev(async () => { present(null, { whole: true }); await new Promise(r => setTimeout(r, 200)); const o = $('#present'), t = o.querySelector('.card.frame'), r = { bg: getComputedStyle(o).backgroundColor, ink: o.querySelector('.pstage').dataset.ink || '', tex: getComputedStyle(o.querySelector('.pstage')).backgroundImage !== 'none', text: getComputedStyle(o.querySelector('.card.shape[data-kind=text] textarea')).color }; return r; });
    const end = async () => { await p.keyboard.press('Escape'); await sleep(300); };
    await ev(() => { S.boardBg[cur] = { pat: 'dots', tone: 'light', colour: '#E3E8DC' }; applyCanvasBg(); }); const a = await go(); await sleep(300); await shot('present-sage.png'); await end();
    const pr = await ev(() => { const w = window.print; window.print = () => {}; printSlides(slidesFor()); const g = document.querySelector('#print .ppage'), r = [g.dataset.ink, g.dataset.pat, getComputedStyle(g).backgroundColor].join(); $('#print').remove(); setTimeout(() => { window.print = w; }, 1000); return r; });
    await ev(() => { S.boardBg[cur] = {}; applyCanvasBg(); }); const u = await go(); await end();
    return must(a.bg === 'rgb(227, 232, 220)' && a.ink === 'light' && a.tex && a.text === 'rgb(20, 17, 15)' && pr === 'light,dots,rgb(227, 232, 220)' && u.bg === 'rgb(0, 0, 0)' && !u.ink && !u.tex, { a, pr, u }); });
  await check('The minimap shows the board’s colour once one is picked', async () => {
    await ev(() => { toggleMinimap(true); }); await sleep(200); const at = () => ev(() => { drawMinimap(); const m = $('#minimap'); return [...m.getContext('2d').getImageData(1, 1, 1, 1).data].join(); });
    const none = await at(); await ev(() => { S.boardBg[cur] = { pat: 'dots', tone: 'light', colour: '#E3E8DC' }; applyCanvasBg(); }); const some = await ev(() => [...$('#minimap').getContext('2d').getImageData(1, 1, 1, 1).data].join()); /* without asking for a redraw */ await shot('minimap-sage.png'); await ev(() => toggleMinimap(false)); return must(none === '0,0,0,0' && some === '227,232,220,255', { none, some }); });

  // ---------- Map, Page, Slides: the same picker ----------
  await ev(async () => { const st = store.tools;
    await st.putToolDoc('maps', { id: 'cpmap', title: 'Map bg', kind: 'mind', direction: 'right', rootId: 'a', nodes: { a: { text: 'Centre' }, b: { text: 'Idea' } }, edges: [{ id: 'e1', from: 'a', to: 'b', label: 'then' }], labels: [{ id: 'l1', text: 'Free label', x: 40, y: 40 }] });
    await st.putToolDoc('maps', { id: 'cpold', title: 'Old map', kind: 'mind', direction: 'right', rootId: 'a', nodes: { a: { text: 'Centre' } }, edges: [], background: '#1F3B36' });
    await st.putToolDoc('pages', { id: 'cppage', title: 'Page bg', template: 'blank', props: {}, blocks: [{ id: 'p1', type: 'p', text: 'Hello page' }] });
    await st.putToolDoc('decks', { id: 'cpdeck', title: 'Deck bg', size: '16:9', slides: [{ id: 's1', items: [{ id: 'i1', x: 80, y: 80, w: 500, h: 90, own: { type: 'heading', text: 'Hello slide' } }] }, { id: 's2', items: [] }] }); });
  const open = async (t, id) => { await closeAll(); await ev(async (t, id) => { await setTool(t); toolDocOpen = id; await renderTool(); }, t, id); await sleep(600); };
  const saved = (st, id) => ev((st, id) => store.tools.toolDoc(st, id), st, id);
  const TOOLS = [['map', 'cpmap', 'maps', '.mprail', '.mpscroll', d => d, 'Reset map'], ['page', 'cppage', 'pages', '.pgrail', '.pgpaper', d => d, 'Reset page'], ['slides', 'cpdeck', 'decks', '.dkrail', '.dkcanvas.edit', d => d.slides[0], 'Use on all slides,Reset slide']];
  for (const [t, id, st, rail, surf, part, foot] of TOOLS) await check(`${t}: the same picker colours it, with texture and readable ink; saved, undoable, and Reset removes it`, async () => {
    await open(t, id); const before = await ev(s => getComputedStyle(document.querySelector(s)).backgroundColor, surf); await p.click(`${rail} [data-tool=background]`); await sleep(400);
    const ui = await ev(() => [document.querySelectorAll('.bgcol').length, document.querySelectorAll('.bgsw').length, document.querySelectorAll('.bgcol.on').length, [...document.querySelectorAll('.bgfoot .pbtn')].map(x => x.textContent).join()].join('|'));
    await pick('Sage'); await tex('lines'); await sleep(200); await shot(`picker-${t}.png`);
    const look = await ev(s => { const e = document.querySelector(s), c = getComputedStyle(e), q = e.querySelector('.mpfree, .pgtext, .dko-heading, .dkh') || e; return { bg: c.backgroundColor, img: c.backgroundImage.slice(0, 15), text: getComputedStyle(q).color, open: document.querySelectorAll('.pop:not(.closing)').length, focus: document.activeElement.title }; }, surf);
    await sleep(900); const d = part(await saved(st, id)); await closeAll(); await ev(() => $('#undoBtn').click()); await sleep(300); await ev(() => $('#undoBtn').click()); await sleep(900); const u = part(await saved(st, id));
    await p.click(`${rail} [data-tool=background]`); await sleep(350); await pick('Plum'); await ev(() => document.querySelector('.bgreset').click()); await sleep(1000); const r = part(await saved(st, id)), after = await ev(s => getComputedStyle(document.querySelector(s)).backgroundColor, surf); await p.keyboard.press('Escape'); await sleep(350); const foc = await ev(() => document.activeElement && document.activeElement.dataset.tool);
    return must(ui === `11|6|0|${foot}` && look.bg === 'rgb(227, 232, 220)' && look.img === 'linear-gradient' && look.text === 'rgb(20, 17, 15)' && look.open === 1 && look.focus === 'Lines' && d.background === '#E3E8DC' && d.texture === 'lines' && !u.background && !u.texture && !r.background && !r.texture && after === before && foc === 'background', { ui, look, d: [d.background, d.texture], u: [u.background, u.texture], r: [r.background, r.texture], before, after, foc }); });
  await check('Slides: “Use on all slides” copies colour and texture to every slide; the web page export has both', async () => {
    await open('slides', 'cpdeck'); await p.click('.dkrail [data-tool=background]'); await sleep(350); await pick('Forest'); await tex('dots'); await ev(() => document.querySelector('.bgfoot .pbtn').click()); await sleep(300); await shot('picker-slides-all.png');
    const r = await ev(async () => ({ s: DK.deck.slides.map(s => s.background + s.texture).join(), l: document.querySelector('.bgfoot .pbtn').textContent.trim(), html: await deckHtml(DK.deck) })); await closeAll();
    return must(r.s === '#0F1A16dots,#0F1A16dots' && r.l === 'Used on all slides' && /data-pat="dots"/.test(r.html) && /\.dkcanvas[^{]*\[data-pat="?dots"?\][^{]*\{[^}]*radial-gradient/.test(r.html), { s: r.s, l: r.l }); });
  await check('An older map keeps its colour with no texture, shown as Custom; a bad texture in a document is dropped', async () => {
    await open('map', 'cpold'); await p.click('.mprail [data-tool=background]'); await sleep(350);
    const r = await ev(() => { const c = getComputedStyle(document.querySelector('.mpscroll')); return [c.backgroundColor, c.backgroundImage, document.querySelector('.bgcol.on').title, document.querySelector('.bgsw.on').title, MP.doc.background].join('|'); }); await closeAll();
    const bad = await ev(async () => { const d = await store.tools.putToolDoc('maps', { id: 'cpbad', title: 'x', nodes: {}, edges: [], background: 'url(x)', texture: 'url(x)' }); return [d.background, d.texture].join(); });
    return must(r === 'rgb(31, 59, 54)|none|Custom colour|Plain|#1F3B36' && bad === ',', { r, bad }); });
  await check('Page panel: “Colour and texture” opens the same picker', async () => {
    await open('page', 'cppage'); await ev(() => document.querySelector('.pgpanel .pgbgbtn').click()); await sleep(350); const n = await ev(() => document.querySelectorAll('.bgpick .bgcol').length); await pick('Cream'); const r = await ev(() => [PG.doc.background, document.querySelectorAll('.pop:not(.closing)').length].join()); await closeAll(); await ev(() => setTool('board')); await sleep(500); return must(n === 11 && r === '#EFE6D4,1', { n, r }); });
  await check('Phone (390px): a bottom sheet across the screen, 44px targets, nothing scrolls sideways; also from a map', async () => {
    await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true }); await p.reload({ waitUntil: 'load' }); await ready(); await ev(async () => { const id = Object.values(S.cards).find(c => c.title === 'Canvas test').id; openBoard(id); await new Promise(r => setTimeout(r, 300)); $('#bgTool').click(); }); await sleep(600); await shot('picker-390.png');
    const m = () => ev(() => { const q = document.querySelector('.pop'), r = q.getBoundingClientRect(), small = [...q.querySelectorAll('button')].filter(x => { const b = x.getBoundingClientRect(); return b.width < 43.5 || b.height < 43.5; }).map(x => x.title || x.textContent); const cut = [...q.querySelectorAll('button')].filter(x => { const b = x.getBoundingClientRect(); return b.left < 0 || b.right > innerWidth; }).length;
      return { sheet: q.classList.contains('sheetpop'), bottom: Math.round(innerHeight - r.bottom), l: r.left, r: innerWidth - r.right, small, cut, side: q.scrollWidth - q.clientWidth, page: document.documentElement.scrollWidth - innerWidth }; });
    const a = await m(); await ev(() => document.querySelector('.bgcol.custom').click()); await sleep(200); const c = await m(); await shot('picker-390-custom.png'); await closeAll();
    await open('map', 'cpold'); await ev(() => document.querySelector('.mprail [data-tool=background]').click()); await sleep(500); const d = await m(); const ok = x => x.sheet && x.bottom === 0 && x.l === 8 && x.r === 8 && !x.small.length && !x.cut && x.side <= 0 && x.page <= 0;
    return must(ok(a) && ok(c) && ok(d), { a, c, d }); });
  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
