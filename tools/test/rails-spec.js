// #125: a toolbar for every tool, as docs/VISION.md section 4a says: the rails' shape, order, tooltips and shared keys, and
// the Outline toolbar (heading levels, bullet, numbered, to-do, tag, filter, Trash last).
// Usage: node test/rails-spec.js [appUrl] [shotDir]
const path = require('path'), fs = require('fs'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3];
const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, protocolTimeout: 240000 });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards && typeof started !== 'undefined' && started, { timeout: 90000 }); await sleep(1000);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ev = (f, ...a) => p.evaluate(f, ...a), key = async k => { await p.keyboard.press(k); await sleep(250); };
  const shot = async n => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n) }); } };
  const eq = (got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(JSON.stringify(got) + ' ≠ ' + JSON.stringify(want)); return true; };
  const open = async (store_, tool_, doc) => { await ev(async (s, t, d) => { await store.tools.putToolDoc(s, d); await setTool(t); toolDocOpen = d.id; await renderTool(); }, store_, tool_, doc); await sleep(900); };
  // the shape every rail shares: 56px, rounded, Trash last after a divider, the active tool neutral (never orange)
  const rail = sel => ev(sel => { const r = document.querySelector(sel), cs = getComputedStyle(r), kids = [...r.children].filter(x => getComputedStyle(x).display !== 'none'), on = r.querySelector('.tool.on, .tool.active'), last = kids[kids.length - 1];
    const probe = document.createElement('i'); probe.style.backgroundColor = 'var(--sel-bg)'; document.body.append(probe); const selBg = getComputedStyle(probe).backgroundColor; probe.remove();
    const colours = on ? [on, ...on.querySelectorAll('*')].map(e => getComputedStyle(e)).flatMap(c => [c.backgroundColor, c.color, c.stroke, c.boxShadow]).join(' ') : '';
    const pill = r.querySelector('.railpill, .rpill'), onBg = on && getComputedStyle(on).backgroundColor;
    return { w: Math.round(r.getBoundingClientRect().width), round: parseFloat(cs.borderRadius) >= 8, last: /trash/i.test(last.id + last.className), div: kids[kids.length - 2].classList.contains('rdiv'), on: !!on, neutral: !!on && (onBg === selBg || onBg === 'rgba(0, 0, 0, 0)'), orange: /241, 90, 36/.test(colours) }; }, sel);
  const good = { w: 56, round: true, last: true, div: true, on: true, neutral: true, orange: false };
  const shortcutTips = sel => ev(sel => [...document.querySelectorAll(sel + ' .tool')].filter(t => t.id !== 'bgTool' && t.getClientRects().length).filter(t => !(t.getAttribute('aria-keyshortcuts') || /\([A-Z]\)/.test(t.title)) || !/\((V \/ Esc|[A-Z]|Tab|Del)( |\))/.test((t.title || '') + ' ' + t.getAttribute('aria-label'))).map(t => t.getAttribute('aria-label')), sel);

  /* ---------- Board ---------- */
  await check('Board rail: 56 px, rounded, neutral active tool, divider then Trash last; every tool has a key in its tooltip', async () => { eq(await rail('#tools'), good); eq(await shortcutTips('#tools'), []);
    await ev(() => $('#tools [data-tool=link]').focus()); eq(await ev(() => /\(.*K/.test(getComputedStyle($('#tools [data-tool=link]'), '::after').content)), true); await ev(() => document.activeElement.blur()); });
  await check('Board: the order is Select, Boards, Note, Link, (Picture), To-do, Draw, Templates, divider, Trash', async () => eq(await ev(() => { const k = [...$('#tools').children].map(x => x.id || x.dataset.tool || '|'); return k.slice(k.indexOf('selectTool')); }), ['selectTool', 'boardsTool', 'note', 'link', 'picTool', 'todo', 'drawTool', 'tplTool', '|', 'trashTool']));
  await check('Board: K asks for a link, like the Link tool; C adds a to-do list and undo takes it away', async () => {
    const todos = () => ev(() => Object.values(S.cards).filter(c => c.board === cur && !c.trashed && c.type === 'todo').length), out = () => ev(() => { document.activeElement.blur(); select(null); }), n = await todos();
    await out(); await key('k'); eq(await ev(() => /Add a link/.test(($('.modal') || {}).textContent)), true); await key('Escape'); await sleep(300); eq(await ev(() => !document.querySelector('.modal-bg:not(.closing)')), true);
    await out(); await key('c'); eq(await todos(), n + 1); await out(); await ev(() => undo()); await sleep(200); return eq(await todos(), n); });
  await check('Board: S opens Draw, M opens Templates; T, P, R and O keep doing what they did; keys do nothing while typing', async () => {
    await ev(() => { document.activeElement.blur(); select(null); }); await key('s'); eq(await ev(() => !$('#rightbar').hidden), true); await key('Escape'); await sleep(300);
    await ev(() => document.activeElement.blur()); await key('m'); eq(await ev(() => !!document.querySelector('.modal, .tplpop, .pop')), true); await key('Escape'); await ev(() => document.querySelectorAll('.modal-bg, .pop').forEach(x => x.remove()));
    await ev(() => { document.activeElement.blur(); select(null); }); await key('p'); eq(await ev(() => mode), 'pen'); await key('v'); eq(await ev(() => mode), null);
    const n0 = await ev(() => Object.keys(S.cards).length); await ev(() => { const i = document.createElement('input'); i.id = 'tt'; document.body.append(i); i.focus(); }); await p.keyboard.type('kcsmtro'); await sleep(150);
    const r = [await ev(() => $('#tt').value), await ev(() => Object.keys(S.cards).length) - n0, await ev(() => $('#rightbar').hidden)]; await ev(() => $('#tt').remove()); eq(r, ['kcsmtro', 0, true]); });

  /* ---------- Map ---------- */
  await open('maps', 'map', { id: 'rsm', title: 'Map', spaceId: null, tags: [], kind: 'mind', direction: 'right', rootId: 'a', nodes: { a: { text: 'Plan' }, b: { text: 'Design' }, c: { text: 'Build' } }, edges: [{ id: 'e1', from: 'a', to: 'b' }, { id: 'e2', from: 'a', to: 'c' }], groups: [{ id: 'g1', label: 'Group', members: ['b', 'c'] }] });
  const out = sel => ev(sel => document.querySelector(sel + ' [data-tool=select]').focus(), sel);
  await check('Map rail: the shared look; every tooltip has its key, also when the tool is off', async () => { await ev(() => mpSetTool('select')); eq(await rail('.mprail'), good); eq(await shortcutTips('.mprail'), []);
    await ev(() => { MP.sel = null; MP.pick = null; drawMap(); }); eq(await ev(() => $('.mprail [data-tool=trash]').getAttribute('aria-label')), 'Delete (Del) — Select something on the map first'); });
  await check('Map: R and O pick the rectangle and circle nodes, T and L the label', async () => {
    const got = []; for (const k of ['r', 'o', 't', 'v', 'l', 'v']) { await out('.mprail'); await key(k); got.push(await ev(() => MP.tool + (MP.tool === 'node' ? ':' + MP.shape : ''))); }
    return eq(got, ['node:rect', 'node:circle', 'label', 'select', 'label', 'select']); });
  await check('Map: drag a group box by its name: its ideas move with it, others stay; one undo puts them back', async () => {
    const pos = () => ev(() => Object.fromEntries(['a', 'b', 'c'].map(k => { const r = $(`.mpnode[data-id="${k}"]`).getBoundingClientRect(), z = $('.mpnode[data-id="a"]').getBoundingClientRect(); return [k, [Math.round((r.x - z.x) / MP.k), Math.round((r.y - z.y) / MP.k)]]; })));
    const p0 = await pos(), u0 = await ev(() => MP.undo.length), t = await ev(() => { const r = $('.mpglabel').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await p.mouse.move(t.x, t.y); await p.mouse.down(); await p.mouse.move(t.x + 60, t.y + 40, { steps: 6 }); await p.mouse.up(); await sleep(700);
    const p1 = await pos(), k = await ev(() => MP.k), dx = Math.round(60 / k); if (!(Math.abs(p1.b[0] - p0.b[0] - dx) < 3 && Math.abs(p1.c[0] - p0.c[0] - dx) < 3)) throw new Error(JSON.stringify({ p0, p1, dx }));
    eq(await ev(() => MP.undo.length), u0 + 1); await ev(() => mpHistory('undo')); await sleep(700); return eq(await pos(), p0); });

  /* ---------- Page ---------- */
  await open('pages', 'page', { id: 'rsp', title: 'Page', spaceId: null, tags: [], template: 'blank', props: {}, blocks: [{ id: 'b1', type: 'p', text: 'One' }, { id: 'b2', type: 'divider' }] });
  await check('Page rail: the shared look; Shape, Line and Pen are off with “Coming in layout mode” and their key', async () => { eq(await rail('.pgrail'), good); eq(await shortcutTips('.pgrail'), []);
    eq(await ev(() => ['shape', 'line', 'pen'].map(t => { const x = $(`.pgrail [data-tool=${t}]`); return x.getAttribute('aria-disabled') + x.getAttribute('aria-label'); }).map(x => x.replace(/ \(a Divider.*/, ''))), ['trueShape (S) — Coming in layout mode', 'trueLine (L) — Coming in layout mode', 'truePen (P) — Coming in layout mode']);
    await out('.pgrail'); await key('p'); return eq(await ev(() => [/Coming in layout mode/.test($('#toast').textContent), PG.doc.blocks.length]), [true, 2]); });
  await check('Page: page size, margins and guides are listed and wait for layout mode; disabled block buttons say why', async () => {
    eq(await ev(() => [...document.querySelectorAll('.pgpanel .pbtn:disabled')].filter(x => /Coming in layout mode/.test(x.title)).map(x => x.textContent)), ['Page size', 'Margins', 'Guides']);
    await ev(() => { PG.focusId = 'b2'; pgChrome(); }); return eq(await ev(() => [...document.querySelectorAll('.pgbar .pgbb:disabled')].filter(x => !/ — /.test(x.title)).length), 0); });

  /* ---------- Slides ---------- */
  await open('decks', 'slides', { id: 'rsd', title: 'Deck', spaceId: null, tags: [], size: '16:9', frozen: false, slides: [{ id: 's1', title: 'One', items: [] }] });
  await check('Slides rail: the shared look and a key in every tooltip; R draws a rectangle, L a line; O is still Sources, H Heading', async () => {
    eq(await rail('.dkrail'), good); eq(await shortcutTips('.dkrail'), []); const got = [];
    for (const k of ['r', 'l', 'p', 'm', 'e', 'v']) { await ev(() => document.activeElement.blur()); await key(k); got.push(await ev(() => DK.tool + (DK.tool === 'shape' ? ':' + DK.shape : ''))); }
    eq(got, ['shape:rect', 'shape:line', 'pen', 'highlight', 'eraser', 'select']); await key('o'); eq(await ev(() => DK.panel), 'sources'); await key('o');
    await key('r'); const c = await p.$('.dkcanvas.edit').then(x => x.boundingBox()); await p.mouse.move(c.x + 100, c.y + 100); await p.mouse.down(); await p.mouse.move(c.x + 260, c.y + 200, { steps: 5 }); await p.mouse.up(); await sleep(250);
    eq(await ev(() => DK.deck.slides[0].items.map(i => i.own.kind)), ['rect']); await ev(() => deckHistory('undo')); await sleep(150); return eq(await ev(() => DK.deck.slides[0].items.length), 0); });

  /* ---------- Outline ---------- */
  const I = (id, text, depth, more) => Object.assign({ id, text, depth, kind: 'text' }, more);
  await open('outlines', 'outline', { id: 'rso', title: 'Trip', spaceId: null, tags: [], items: [I('h', 'Before we go', 0, { kind: 'heading' }), I('a', 'Book the train', 1, { kind: 'todo', done: true }), I('c', 'Pack a bag', 1, { kind: 'todo', done: false }), I('d', 'Ideas', 0), I('e', 'Walk by the river', 1), I('f', 'Visit the market', 1)] });
  const foc = id => ev(id => { const t = $(`.olrow[data-id="${id}"] .oltext`); t.focus(); t.setSelectionRange(t.value.length, t.value.length); }, id), cl = c => ev(c => $('.olbar .olb-' + c).click(), c).then(() => sleep(200));
  const it = id => ev(id => { const { id: _, depth, text, ...r } = OL.doc.items.find(x => x.id === id); return r; }, id), bul = () => ev(() => [...document.querySelectorAll('.olrow .olbullet')].map(x => x.textContent).filter(Boolean).join(' '));
  await check('Outline toolbar: everything 4a names, Trash last; no left rail; tooltips have keys and disabled buttons say why', async () => {
    const r = await ev(() => { const bs = [...document.querySelectorAll('.olbar .pgbb')]; return { ids: bs.map(x => [...x.classList].find(c => c.startsWith('olb-')).slice(4)).join(' '), kinds: [...$('.olbkind').options].map(o => o.textContent).filter(t => t !== 'No line selected').join(), why: bs.filter(x => x.disabled && !/ — /.test(x.title)).length, keys: bs.filter(x => !x.disabled && !/\(.+\)/.test(x.title)).map(x => x.title), rail: !!document.querySelector('#toolView .trail') }; });
    return eq([r.ids, r.kinds, r.why, r.keys.filter(k => !/^Send to Slides/.test(k)), r.rail], ['text num todo outdent indent up down done due tag collapse expand filter slides undo redo trash', 'Bullet,Numbered,To-do,Heading 1,Heading 2,Heading 3', 0, [], false]); });
  await check('Outline: heading levels 2 and 3 look different, are saved, and turn back into a bullet', async () => {
    const size = () => ev(() => parseFloat(getComputedStyle($('.olrow[data-id="d"] .oltext')).fontSize)); const s = [];
    for (const k of ['heading', 'heading2', 'heading3']) { await foc('d'); await p.select('.olbkind', k); await sleep(150); s.push(await size()); }
    if (!(s[0] > s[1] && s[1] > s[2])) throw new Error(s.join()); await ev(() => olSave()); eq(await ev(async () => (await store.tools.toolDoc('outlines', 'rso')).items.find(x => x.id === 'd').level), 3);
    await foc('d'); await cl('text'); return eq(await it('d'), { kind: 'text' }); });
  await check('Outline: Numbered numbers neighbours 1, 2, 3; Enter carries on; “1. ” and “## ” typed at the start work; undo; saved', async () => {
    await foc('e'); await cl('num'); await foc('f'); await cl('num'); eq(await bul(), '• 1. 2.'); await foc('f'); await key('Enter'); await p.keyboard.type('Eat out'); await sleep(100); eq(await bul(), '• 1. 2. 3.');
    await key('Enter'); await key('Backspace'); await p.keyboard.type('1. '); await sleep(150); eq(await bul(), '• 1. 2. 3. 4.'); await key('Backspace'); await p.keyboard.type('## Next'); await sleep(200);
    eq(await ev(() => { const x = OL.doc.items[OL.doc.items.length - 1]; return [x.kind, x.level, x.text]; }), ['heading', 2, 'Next']); await ev(() => olSave());
    eq(await ev(async () => (await store.tools.toolDoc('outlines', 'rso')).items.filter(x => x.num).length), 3); eq(await ev(() => olSnapshot(OL.doc, 'd').content.items.map(x => x.num || 0)), [0, 1, 2, 3, 0]);
    await foc('e'); await cl('text'); eq(await bul(), '• • 1. 2.'); await ev(() => olHistory('undo')); await sleep(150); return eq(await bul(), '• 1. 2. 3.'); });
  await check('Outline: Tag adds #word to the line and takes it away again', async () => {
    await foc('c'); await cl('tag'); await p.keyboard.type('Must do'); await key('Enter'); eq(await ev(() => { const x = OL.doc.items.find(x => x.id === 'c'); return [x.text, x.tags]; }), ['Pack a bag #must-do', ['must-do']]);
    await foc('e'); await cl('tag'); await ev(() => $('.oltagrow .pbtn').click()); await sleep(150); eq((await it('e')).tags, ['must-do']); await foc('e'); await cl('tag'); await ev(() => $('.oltagrow .pbtn').click()); await sleep(150);
    return eq(await ev(() => { const x = OL.doc.items.find(x => x.id === 'e'); return [x.text, x.tags || null]; }), ['Walk by the river', null]); });
  await check('Outline filter: open, done and a tag show matches with the lines above them; nothing is changed; new lines stay in sight', async () => {
    const rows = () => ev(() => [...document.querySelectorAll('.olrow')].map(r => (r.classList.contains('ctx') ? '(' + r.dataset.id + ')' : r.dataset.id)).join(' ')), doc0 = await ev(() => JSON.stringify(OL.doc.items)), got = [];
    for (const f of ['Open to-dos', 'Done to-dos', '#must-do']) { await cl('filter'); await ev(f => [...document.querySelectorAll('.olfiltermenu .mitem')].find(x => x.textContent === f).click(), f); await sleep(200); got.push(await rows()); }
    eq(got, ['(h) c', '(h) a', '(h) c']); eq(await ev(() => /Showing 1 line tagged #must-do/.test($('.olfilter').textContent)), true); eq(await ev(() => JSON.stringify(OL.doc.items)), doc0);
    if (SHOTS) await shot('125-outline-filter.png'); await foc('c'); await key('Enter'); await p.keyboard.type('Snacks'); await sleep(100); eq(await ev(() => [document.querySelectorAll('.olrow').length, document.activeElement.value]), [3, 'Snacks']);
    await ev(() => $('.olfilter .btn').click()); await sleep(200); return eq(await ev(() => [document.querySelectorAll('.olrow').length === OL.doc.items.length, !!$('.olfilter')]), [true, false]); });
  await check('Outline keys: Tab, Shift+Tab, Ctrl+Enter, Alt+Shift+F (filter), Alt+Shift+Delete (with undo)', async () => {
    const combo = async (...ks) => { for (const k of ks.slice(0, -1)) await p.keyboard.down(k); await p.keyboard.press(ks[ks.length - 1]); for (const k of ks.slice(0, -1).reverse()) await p.keyboard.up(k); await sleep(200); };
    const dep = () => ev(() => OL.doc.items.find(x => x.id === 'd').depth); await foc('d'); await key('Tab'); const a = await dep(); await combo('Shift', 'Tab'); eq([a, await dep()], [1, 0]);
    await foc('c'); await combo('Control', 'Enter'); eq((await it('c')).done, true); await foc('c'); await combo('Alt', 'Shift', 'KeyF'); eq(await ev(() => !!$('.olfiltermenu')), true); await key('Escape');
    const n = await ev(() => OL.doc.items.length); await foc('c'); await combo('Alt', 'Shift', 'Delete'); eq(await ev(() => OL.doc.items.length), n - 1); await ev(() => olHistory('undo')); return eq(await ev(() => OL.doc.items.length), n); });
  await check('An old outline (no levels, no numbers) opens and saves unchanged', async () => {
    const items = [I('x', 'Head', 0, { kind: 'heading' }), I('y', 'Line', 1), I('z', 'Do', 1, { kind: 'todo', done: false })]; await open('outlines', 'outline', { id: 'rsold', title: 'Old', spaceId: null, tags: [], items });
    await ev(() => olSave()); return eq(await ev(async () => (await store.tools.toolDoc('outlines', 'rsold')).items), items); });

  /* ---------- looks ---------- */
  if (SHOTS) { const go = (t, id) => ev(async (t, id) => { await setTool(t); if (id) { toolDocOpen = id; await renderTool(); } const x = $('#toast'); if (x) x.className = ''; }, t, id).then(() => sleep(900));
    for (const [w, dark] of [[1300, false], [1300, true], [390, true]]) { await p.setViewport({ width: w, height: 860 }); await ev(d => { document.body.classList.toggle('dark', d); }, dark);
      for (const [t, id] of [['outline', 'rso'], ['page', 'rsp'], ['map', 'rsm'], ['slides', 'rsd'], ['board', null]]) { await go(t, id); if (t === 'outline') await foc('e'); await shot(`125-${t}-${w}-${dark ? 'dark' : 'light'}.png`); } } }
  await check('Phone width: the Outline toolbar is one row that scrolls inside itself; the page does not scroll sideways', async () => {
    await p.setViewport({ width: 390, height: 820 }); await ev(async () => { await setTool('outline'); toolDocOpen = 'rso'; await renderTool(); }); await sleep(700);
    const r = await ev(() => { const x = $('.olbar'); return { h: x.getBoundingClientRect().height < 64, inside: x.scrollWidth > x.clientWidth, over: document.documentElement.scrollWidth - innerWidth, small: [...x.querySelectorAll('.pgbb')].filter(b => b.getBoundingClientRect().height < 44 || b.getBoundingClientRect().width < 44).length }; });
    return eq(r, { h: true, inside: true, over: 0, small: 0 }); });
  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
