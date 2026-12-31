// #123 (VISION 6, v1.2). 1: How to use, GitHub, Support and Collaborate are quiet buttons in the top bar; on narrow
// screens the first three are in the ··· menu; the bar is one line and nothing covers the tabs, the save status or search.
// 2: "Save to a file" always asks what to save, then opens the file window; where there is none (or it will not open) it
// offers Download and says why; cancelling changes nothing; "Everything" holds the maps, outlines, pages and decks too, and
// opening it brings them back without replacing any of yours. 3: spellcheck is off, with a switch in Settings.
// Usage: node test/topbar-buttons.js [appUrl] [shotDir]
const path = require('path'), fs = require('fs'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3]; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const errors = [];
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, String(e && e.message || e).slice(0, 600)]); } };
  const need = (ok, info) => { if (!ok) throw new Error(JSON.stringify(info)); return true; };
  const newPage = async (setup, arg) => {
    const ctx = await b.createBrowserContext(), p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message));
    await p.setRequestInterception(true); p.on('request', r => /^(http:\/\/localhost|data:|blob:)/.test(r.url()) ? r.continue() : r.abort());
    await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.previews', 'off'); });
    if (setup) await p.evaluateOnNewDocument(setup, arg);
    await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load', timeout: 90000 }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards && typeof SLIDES_TOOL !== 'undefined' && SLIDES_TOOL, { timeout: 60000 }); await sleep(900);
    return p;
  };
  const shot = async (p, n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n) }); } };

  /* ---------- 1. the top bar ---------- */
  let p = await newPage(); const ev = (f, ...a) => p.evaluate(f, ...a);
  await ev(() => { const bd = makeCard('board', cur, { x: 3000, y: 3000, title: 'Quarterly planning board' }); save(); openBoard(bd.id); }); await sleep(500);
  const bar = () => ev(() => {
    const vis = e => e && e.getClientRects().length > 0, box = e => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; };
    const tabs = document.querySelector('#viewSwitch'), pill = document.querySelector('#statusPill'), left = document.querySelector('.tbleft'), head = box(document.querySelector('header'));
    const right = [...document.querySelectorAll('.tbright > *')].map(e => e.classList.contains('menuwrap') ? e.firstElementChild : e).filter(vis);
    const all = [document.querySelector('#logo'), pill, document.querySelector('#tipTop'), tabs, document.querySelector('#updTop'), ...right].filter(vis) /* #173, #174 */, bs = all.map(box), hits = [];
    bs.forEach((x, i) => bs.forEach((y, j) => { if (j > i && x.l < y.r - .5 && y.l < x.r - .5 && x.t < y.b - .5 && y.t < x.b - .5) hits.push((all[i].id || all[i].className) + '/' + (all[j].id || all[j].className)); }));
    const mids = right.map(e => { const r = box(e); return (r.t + r.b) / 2; });
    const clipped = [...pill.querySelectorAll('.pill')].filter(x => x.scrollWidth > x.clientWidth + 1 || x.getBoundingClientRect().right > left.getBoundingClientRect().right + .5).map(x => x.id);
    const nm = pill.querySelector('.fname'), cut = nm && vis(nm) && nm.scrollWidth > nm.clientWidth;
    return { hits, clipped, cut, oneLine: Math.max(...mids) - Math.min(...mids) <= 1, inside: bs.every(r => r.l >= 0 && r.r <= innerWidth + .5) && document.scrollingElement.scrollWidth <= innerWidth, height: head.b - head.t,
      three: ['howTop', 'ghTop', 'supportTop'].map(i => vis(document.getElementById(i))), collab: vis(document.querySelector('#collabBtn')), settings: vis(document.querySelector('#settingsBtn')) };
  });
  const menu = async () => { await p.click('#moreBtn'); await sleep(350); const r = await ev(() => ['howBtn', 'ghBtn', 'supportBtn', 'settingsMenu'].map(i => document.getElementById(i).getClientRects().length > 0)); await p.keyboard.press('Escape'); await sleep(300); return r; };
  for (const w of [1300, 1201, 1100, 900, 768, 390]) await check(`${w} px: one line, nothing covered or cut off; the three buttons are ${w > 1200 ? 'in the bar, not in ···' : 'in ···'}; Collaborate is in the bar`, async () => {
    await p.setViewport({ width: w, height: 820 }); await sleep(350); const r = await bar(), m = await menu(); await shot(p, `topbar-${w}.png`);
    const wide = w > 1200;
    r.tabs = await ev(() => { const t = document.querySelector('#viewSwitch'); return t.scrollWidth <= t.clientWidth + 1; });
    return need(r.tabs && !r.hits.length && !r.clipped.length && !r.cut && r.oneLine && r.inside && r.height === 64 && r.collab && r.three.every(x => x === wide) && m.slice(0, 3).every(x => x !== wide) && m[3] !== r.settings, { r, m }); });
  await check('No width from 360 to 1500 px has a button over the tabs, the save status or search', async () => {
    const bad = []; for (let w = 360; w <= 1500; w += 20) { await p.setViewport({ width: w, height: 820 }); await sleep(60); const r = await bar(); if (r.hits.length || r.clipped.length || !r.oneLine || !r.inside || !r.collab) bad.push([w, r.hits, r.clipped, r.oneLine, r.inside]); }
    return need(!bad.length, bad); });
  await check('A long file name in the save status shortens with … and the Unsorted count stays', async () => {
    const out = []; for (const w of [1300, 1201, 1000]) { await p.setViewport({ width: w, height: 820 }); await sleep(150); out.push(await ev(() => { const n = document.querySelector('#fileChip .fname'), was = n.textContent; n.textContent = 'A very long file name for this board.ideaspace.json'; const u = document.querySelector('#unsortedBtn').getBoundingClientRect(), l = document.querySelector('.tbleft').getBoundingClientRect(); const ok = u.right <= l.right + .5 && u.width > 20 && getComputedStyle(n).textOverflow === 'ellipsis'; n.textContent = was; return ok; })); }
    return need(out.every(Boolean), out); });
  await p.setViewport({ width: 1300, height: 860 }); await sleep(300);
  await check('The four are quiet: only Present has the accent; GitHub is a dark square with an icon only and a safe link', async () => {
    const r = await ev(() => { const bg = i => getComputedStyle(document.getElementById(i)).backgroundColor, g = document.getElementById('ghTop'), q = g.getBoundingClientRect();
      return { bgs: ['howTop', 'ghTop', 'supportTop', 'collabBtn'].map(bg), present: getComputedStyle(document.getElementById('presentBtn')).backgroundColor + getComputedStyle(document.getElementById('presentBtn')).backgroundImage, gh: [q.width, q.height, g.textContent.trim(), g.href, g.target, /noopener/.test(g.rel)], names: ['howTop', 'ghTop', 'supportTop', 'collabBtn'].map(i => document.getElementById(i).getAttribute('aria-label') && document.getElementById(i).title) }; });
    const lum = r.bgs[1].match(/\d+/g).slice(0, 3).every(v => +v < 70);
    return need(!r.bgs.some(x => /241, 90, 36/.test(x)) && /241, 90, 36/.test(r.present) && lum && r.gh[0] === r.gh[1] && r.gh[2] === '' && r.gh[3] === 'https://github.com/souldraft/ideaspace' && r.gh[4] === '_blank' && r.gh[5] && r.names.every(Boolean), r); });
  await check('Each opens what its menu item opens: the tour, Support, Collaborate', async () => {
    await p.click('#howTop'); await sleep(500); const how = await ev(() => !!document.querySelector('.coach')); await p.keyboard.press('Escape'); await sleep(400);
    const read = async () => { await sleep(400); const t = await ev(() => (document.querySelector('.modal') || {}).innerText || ''); await p.keyboard.press('Escape'); await sleep(250); return t; };
    await p.click('#supportTop'); const a = await read(); await ev(() => document.getElementById('supportBtn').click()); const c = await read();
    await p.click('#collabBtn'); await sleep(400); const co = await ev(() => !!document.querySelector('.modal, .pop')); await p.keyboard.press('Escape'); await sleep(250); await ev(() => document.querySelectorAll('.modal-bg, .pop').forEach(x => x.remove()));
    return need(how && a.length > 50 && a === c && co, { how, a: a.slice(0, 80), c: c.slice(0, 80), co }); });
  await check('Search as an icon (1201–1299 px and down to 1081) opens when clicked, and nothing in the bar moves', async () => {
    await p.setViewport({ width: 1240, height: 860 }); await sleep(250); const at = () => ev(() => document.querySelector('#viewSwitch').getBoundingClientRect().left + '|' + document.querySelector('#collabBtn').getBoundingClientRect().left);
    const was = await at(); await p.click('.search'); await sleep(300); await p.keyboard.type('quart'); await sleep(500);
    const r = await ev(() => ({ w: document.querySelector('#q').offsetWidth, on: document.activeElement.id, res: !document.querySelector('#results').hidden })), now = await at();
    await ev(() => { document.querySelector('#q').value = ''; document.activeElement.blur(); document.querySelector('#results').hidden = true; }); await p.setViewport({ width: 1300, height: 860 }); await sleep(200);
    return need(r.w >= 200 && r.on === 'q' && r.res && was === now, { r, was, now }); });

  await p.close();
  /* ---------- 2. Save to a file ---------- */
  // the file window is replaced by the browser's private file system, as in savefile.js; window.__pick = 'cancel' | 'broken'
  const picker = () => { const dir = () => navigator.storage.getDirectory(); window.__asked = 0;
    window.showSaveFilePicker = async o => { window.__asked++; if (window.__pick === 'cancel') throw new DOMException('no', 'AbortError'); if (window.__pick === 'broken') throw new DOMException('blocked', 'SecurityError'); return (await dir()).getFileHandle(o.suggestedName, { create: true }); };
    window.showOpenFilePicker = async () => [await (await dir()).getFileHandle(window.__openName)]; };
  const seed = q => q.evaluate(async () => {
    const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    S.spaces.push({ id: 'sWork', name: 'Work' }); makeCard('board', 'sWork', { id: 'bPlan', title: 'Plan', x: 40, y: 40 }); makeCard('board', 'sWork', { id: 'bDraft', title: 'Draft', x: 400, y: 40 }); makeCard('note', 'bPlan', { id: 'nPlan', x: 10, y: 10, text: 'plan note' }); save(); await saveNow();
    await store.tools.putToolDoc('maps', { id: 'm1', title: 'My map', kind: 'mind', direction: 'right', nodes: { a: { text: 'Root idea', x: 0, y: 0 } }, edges: [], rootId: 'a' });
    await store.tools.putToolDoc('outlines', { id: 'o1', title: 'My outline', items: [{ id: 'i1', text: 'First line', depth: 0, kind: 'todo', done: true }] });
    await store.tools.putToolDoc('pages', { id: 'p1', title: 'My page', template: 'blank', props: {}, blocks: [{ id: 'b1', type: 'p', text: 'A paragraph' }, { id: 'b2', type: 'image', src: PNG }] });
    await store.tools.putToolDoc('decks', { id: 'd1', title: 'My deck', size: '16:9', frozen: false, slides: [{ id: 's1', title: 'One', items: [] }] });
    await store.tools.putLink({ id: 'ln-1', from: { tool: 'map', doc: 'm1', part: 'a' }, to: { tool: 'slides', doc: 'd1' }, mode: 'send', at: 1 });
    openBoard('bPlan');
  });
  const docs = q => q.evaluate(async () => { const o = {}; for (const k of ['maps', 'outlines', 'pages', 'decks']) o[k] = (await store.tools.toolDocs(k)).map(d => d.title).sort(); return o; });
  const file = (q, n) => q.evaluate(async n => { try { return JSON.parse(await (await (await (await navigator.storage.getDirectory()).getFileHandle(n)).getFile()).text()); } catch { return null; } }, n);
  const waitFor = (q, f, ...a) => q.waitForFunction(f, { timeout: 25000, polling: 200 }, ...a).then(() => true, () => false);
  const EVERY = 'Ideaspace - everything.ideaspace.json';
  p = await newPage(picker); await seed(p); await sleep(600);
  await check('Every way in asks first: the save status, the backup reminder and “New board” all open the question; a space lists its boards, ticked', async () => {
    const r = await ev(async () => { const out = []; for (const go of [() => { $('#fileChip').click(); [...document.querySelectorAll('.fmi')].find(x => /Save to a file/.test(x.textContent)).click(); }, () => saveBoardAs(), () => saveBoardAs('bDraft')]) {
        go(); await new Promise(r => setTimeout(r, 250)); const d = document.querySelector('.svdlg'); out.push(d ? [d.querySelector('input[name=svwhat]:checked').value, d.querySelector('[aria-label="File name"]').value, d.querySelectorAll('input[name=svwhat]').length] : null);
        if (d) { d.querySelector('input[value=space]').click(); d.querySelector('select').value = 'sWork'; d.querySelector('select').dispatchEvent(new Event('change', { bubbles: true })); out.push([...d.querySelectorAll('input[data-b]')].map(i => i.checked)); } document.querySelectorAll('.modal-bg').forEach(m => m.remove()); }
      return { out, asked: window.__asked }; });
    return need(r.asked === 0 && JSON.stringify(r.out) === JSON.stringify([['board', 'Plan.ideaspace.json', 3], [true, true], ['board', 'Plan.ideaspace.json', 3], [true, true], ['board', 'Draft.ideaspace.json', 3], [true, true]]), r); });
  await check('Cancel in the question, and in the file window: no link, no file, the question stays open to try again', async () => {
    await ev(() => saveBoardAs()); await sleep(250); await p.keyboard.press('Escape'); await sleep(200); const gone = await ev(() => !document.querySelector('.modal'));
    await ev(() => { window.__pick = 'cancel'; saveBoardAs(); }); await sleep(250); await p.click('.modal .btn.pri'); await sleep(400);
    const r = await ev(() => ({ asked: window.__asked, open: !!document.querySelector('.svdlg'), links: FILES.links.size, chip: $('#fileChip').textContent, btn: document.querySelector('.modal .btn.pri').textContent }));
    return need(gone && r.asked === 1 && r.open && r.links === 0 && /Saved here/.test(r.chip) && r.btn === 'Save', { gone, r }); });
  await check('The file window will not open: the same question offers Download and says why; it downloads', async () => {
    await ev(() => { window.__pick = 'broken'; window.__got = null; window.downloadBlob = async (bl, n) => { window.__got = [n, await bl.text()]; }; }); await p.click('.modal .btn.pri'); await sleep(400);
    const a = await ev(() => [document.querySelector('.modal .btn.pri').textContent, document.querySelector('.svdlg .nbnote').textContent]); await p.click('.modal .btn.pri'); await waitFor(p, () => window.__got); await sleep(200);
    const g = await ev(() => [window.__got && window.__got[0], window.__got && /plan note/.test(window.__got[1]), !document.querySelector('.modal'), FILES.links.size]);
    await ev(() => { window.__pick = null; }); return need(a[0] === 'Download' && /didn’t open its save window/.test(a[1]) && g[0] === 'Plan.ideaspace.json' && g[1] && g[2] && g[3] === 0, { a, g }); });
  await check('A linked board keeps saving on its own; cancelling, or refusing permission for another file, leaves the link as it was', async () => {
    await ev(() => saveBoardAs()); await sleep(250); await p.click('.modal .btn.pri'); await waitFor(p, () => FILES.status.get('bPlan') === 'saved');
    await ev(() => { window.__pick = 'cancel'; saveBoardAs(); }); await sleep(250); await p.click('.modal .btn.pri'); await sleep(300); await p.keyboard.press('Escape'); await sleep(200);
    const kept = await ev(async () => { window.__pick = null; const no = { name: 'other.json', isSameEntry: async () => false, queryPermission: async () => 'denied', requestPermission: async () => 'denied' }; const ok = await linkBoardToFile('bPlan', no); return [ok, FILES.links.get('bPlan').name, FILES.status.get('bPlan')]; });
    await ev(() => { S.cards.nPlan.text = 'changed later'; save(); }); let f = null; for (let i = 0; i < 40 && !(f && f.cards.some(c => c.text === 'changed later')); i++) { await sleep(250); f = await file(p, 'Plan.ideaspace.json'); }
    return need(kept[0] === false && kept[1] === 'Plan.ideaspace.json' && kept[2] === 'saved' && f && f.cards.some(c => c.text === 'changed later'), { kept, f: f && f.cards.map(c => c.text) }); });
  await check('“Everything” holds the maps, outlines, pages (with their pictures) and decks, and keeps saving them as they change', async () => {
    await ev(() => { saveBoardAs(); document.querySelector('.svdlg input[value=all]').click(); }); await sleep(250); await shot(p, 'save-everything.png'); await p.click('.modal .btn.pri'); await waitFor(p, () => FILES.status.get('set:all') === 'saved');
    const f = await file(p, EVERY), t = f && f.tools || {}; const first = { m: (t.maps || []).map(d => d.title), o: (t.outlines || []).map(d => d.title), p: (t.pages || []).map(d => d.title), d: (t.decks || []).map(d => d.title), l: (t.links || []).length, pic: /data:image\/png/.test(JSON.stringify(t.pages || '')), boards: f && f.spaces.length };
    await ev(async () => { await store.tools.putToolDoc('outlines', { ...(await store.tools.toolDoc('outlines', 'o1')), title: 'Renamed outline' }); });
    let g = null; for (let i = 0; i < 40 && !(g && g.tools && g.tools.outlines[0].title === 'Renamed outline'); i++) { await sleep(250); g = await file(p, EVERY); }
    const again = g && g.tools && g.tools.outlines[0].title; await waitFor(p, () => FILES.status.get('set:all') === 'saved');
    return need(first.m[0] === 'My map' && first.o[0] === 'My outline' && first.p[0] === 'My page' && first.d[0] === 'My deck' && first.l === 1 && first.pic && first.boards === 2 && again === 'Renamed outline', { first, again }); });
  const every = JSON.stringify(await file(p, EVERY));
  await check('Opening it where the same documents are: nothing doubles; one you changed is kept, and the file’s comes in as a copy', async () => {
    await ev(async n => { await moveToBrowserOnly('set:all'); await store.tools.putToolDoc('maps', { ...(await store.tools.toolDoc('maps', 'm1')), title: 'My newer map' }); window.__openName = n; openBoardFile(); }, EVERY); await p.waitForSelector('input[name=opwhere][value=new]', { timeout: 15000 });
    await ev(() => document.querySelector('input[name=opwhere][value=new]').click()); await p.click('.modal .btn.pri'); await waitFor(p, async () => (await store.tools.toolDocs('maps')).length === 2); await sleep(800);
    const d = await docs(p), l = await ev(async () => { const copy = (await store.tools.toolDocs('maps')).find(m => m.id !== 'm1'); return (await store.tools.links()).filter(x => x.from.doc === (copy || {}).id && x.to.doc === 'd1').length; });
    return need(JSON.stringify(d) === JSON.stringify({ maps: ['My map (from file)', 'My newer map'], outlines: ['Renamed outline'], pages: ['My page'], decks: ['My deck'] }) && l === 1, { d, l }); });
  await p.close();

  p = await newPage(() => { window.showSaveFilePicker = undefined; window.showOpenFilePicker = undefined; });
  await check('In a browser without a file window (Safari, Firefox), opening the “Everything” file brings all of it back', async () => {
    const tmp = path.join(require('os').tmpdir(), `ideaspace-every-${process.pid}.ideaspace.json`); fs.writeFileSync(tmp, every || '{}');
    await (await p.$('#boardFileIn')).uploadFile(tmp); await p.waitForSelector('input[name=opwhere][value=new]', { timeout: 15000 }); await ev(() => document.querySelector('input[name=opwhere][value=new]').click()); await p.click('.modal .btn.pri');
    await waitFor(p, async () => (await store.tools.toolDocs('decks')).length > 0); await sleep(600); fs.rmSync(tmp, { force: true }); const d = await docs(p);
    const x = await ev(async () => ({ links: (await store.tools.links()).length, pic: /^data:image\/png/.test(((await store.tools.toolDoc('pages', 'p1')) || { blocks: [{}, {}] }).blocks[1].src || ''), item: (await store.tools.toolDoc('outlines', 'o1')).items[0], board: Object.values(S.cards).some(c => c.text === 'changed later') }));
    return need(JSON.stringify(d) === JSON.stringify({ maps: ['My map'], outlines: ['Renamed outline'], pages: ['My page'], decks: ['My deck'] }) && x.links === 1 && x.pic && x.item.text === 'First line' && x.item.done && x.board, { d, x }); });
  await check('There, Save to a file says Download and why, in one sentence, and “Everything” has the documents too', async () => {
    const r = await ev(async () => { let got = null; window.downloadBlob = async (bl, n) => { got = [n, JSON.parse(await bl.text())]; }; saveBoardAs(); await new Promise(r => setTimeout(r, 300)); document.querySelector('.svdlg input[value=all]').click();
      const why = document.querySelector('.svdlg .nbnote').textContent, btn = document.querySelector('.modal .btn.pri'); const word = btn.textContent; btn.click(); for (let i = 0; i < 60 && !got; i++) await new Promise(r => setTimeout(r, 100)); return { why, word, name: got && got[0], maps: got && got[1].tools && got[1].tools.maps.length }; });
    return need(r.word === 'Download' && /can’t keep saving to a file/.test(r.why) && (r.why.match(/\./g) || []).length === 1 && r.name === EVERY && r.maps === 1, r); });
  /* ---------- 3. spellcheck ---------- */
  await check('Check spelling on cards: off to start with, on a note, a task and the side panel', async () => {
    await ev(() => { openBoard('home'); const n = makeCard('note', 'home', { id: 'spN', x: 2000, y: 2000, text: 'mispeled wrds' }); makeCard('todo', 'home', { id: 'spT', x: 2400, y: 2000, items: [{ id: 't1', t: 'anothr one', d: false }] }); save(); render(); }); await sleep(600);
    const r = await ev(() => { openPeek('spN'); const o = [...document.querySelectorAll('.card[data-id="spN"] textarea, .card[data-id="spT"] .tdx, .pktext')].map(e => e.spellcheck); return { o, body: document.body.spellcheck, kept: localStorage.getItem('ideaspace.spellcheck') }; });
    return need(r.o.length >= 3 && r.o.every(x => x === false) && !r.body && r.kept !== 'on', r); });
  await check('The switch in Settings turns it on for the text being typed in right now (note, task, side panel), and off again', async () => {
    const r = await ev(async () => { const t = document.querySelector('.card[data-id="spT"] .tdx'), n = document.querySelector('.card[data-id="spN"] textarea'), k = document.querySelector('.pktext'); n.focus(); openSettings(); await new Promise(r => setTimeout(r, 200));
      const s = document.querySelector('#spellToggle'), label = s.parentNode.textContent; s.click(); const on = [t, n, k].map(e => e.isConnected && e.spellcheck); s.click(); const off = [t, n, k].map(e => e.spellcheck); s.click(); return { label, on, off, kept: localStorage.getItem('ideaspace.spellcheck') }; });
    return need(/Check spelling on cards/.test(r.label) && r.on.every(x => x === true) && r.off.every(x => x === false) && r.kept === 'on', r); });
  await check('It is remembered on this device after a reload', async () => { await ev(() => saveNow()); await p.reload({ waitUntil: 'load', timeout: 90000 }); await waitFor(p, () => typeof S !== 'undefined' && S && S.cards); await sleep(600); return ev(() => document.body.spellcheck === true && spellOn()); });
  await p.close();

  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  const f = results.filter(r => !r[0]).length; console.log(`${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
