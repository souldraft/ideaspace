// Step 2.9: exporting a deck (PDF through the print window, a self-contained web page) and search across tools.
// Usage: node test/export.js [appUrl] [shotDir]
const path = require('path'), fs = require('fs'), os = require('os'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3];
const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
  await p.setViewport({ width: 1300, height: 900 });
  await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const shot = async n => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n) }); } };
  const ev = (f, ...a) => p.evaluate(f, ...a);
  // fixtures: a map, an outline, a page and a deck with a heading, an outline point and a map branch
  await ev(async () => {
    const st = store.v2;
    await st.putToolDoc('maps', { id: 'm1', title: 'Plan', spaceId: null, tags: [], kind: 'mind', direction: 'right', nodes: { r: { text: 'Goal' }, c: { text: 'Zebra step', note: 'Quokka note' } }, edges: [{ id: 'e', from: 'r', to: 'c' }], rootId: 'r' });
    await st.putToolDoc('outlines', { id: 'o1', title: 'Week', spaceId: null, tags: [], items: [{ id: 'l1', text: 'Monday', depth: 0, kind: 'heading' }, { id: 'l2', text: 'Walrus meeting', depth: 1, kind: 'todo', done: false }] });
    await st.putToolDoc('pages', { id: 'p1', title: 'Guide', spaceId: null, tags: [], template: 'blank', props: {}, blocks: [{ id: 'b1', type: 'h1', text: 'Intro' }, { id: 'b2', type: 'table', rows: [['Item', 'Qty'], ['Narwhal kit', '2']] }] });
    const m = await st.toolDoc('maps', 'm1'), o = await st.toolDoc('outlines', 'o1'), ms = mpSnapshot(m, 'r'), os = olSnapshot(o, 'l1');
    await st.putToolDoc('decks', { id: 'd1', title: 'Pitch <b>bold</b>', spaceId: null, tags: [], size: '4:3', frozen: false, slides: [
      { id: 's1', title: 'Hello', notes: 'Say hi to the axolotl', items: [{ id: 'i1', x: 80, y: 80, w: 600, h: 80, own: { type: 'heading', text: 'Welcome <script>x</script>', style: { size: 40 } } }] },
      { id: 's2', title: 'Week', items: [{ id: 'i2', x: 40, y: 60, w: 700, h: os.h, ref: { tool: 'outline', doc: 'o1', part: 'l1', snapshot: os, srcRev: olRev(os), takenAt: 1 } }] },
      { id: 's3', title: 'Plan', items: [{ id: 'i3', x: 60, y: 60, w: ms.w, h: ms.h, ref: { tool: 'map', doc: 'm1', part: 'r', snapshot: ms, srcRev: mpRev(ms), takenAt: 1 } }] }] });
    // the source changes after the deck was made: exports must still show the stored copy
    m.nodes.c.text = 'Zebra step CHANGED'; await st.putToolDoc('maps', m);
    window.__dl = []; window.downloadBlob = (bl, name) => window.__dl.push([bl, name]); window.__printed = 0; window.print = () => { window.__printed++; };
  });

  await check('The deck editor has ⇩ Export: PDF and Web page, with “Include speaker notes”', async () => {
    await ev(() => openDeckAt('d1', 0)); await sleep(800);
    await ev(() => document.querySelector('.dkexport').click()); await sleep(200);
    const r = await ev(() => ({ rows: [...document.querySelectorAll('.modal .xrow b')].map(x => x.textContent).join('|'), notes: !!document.querySelector('.modal input[type=checkbox]') }));
    await shot('deck-export.png');
    return r.rows === 'PDF|Web page (.html)' && r.notes; });
  await check('PDF: one page per slide plus notes pages, sized for the deck (4:3 → 297 × 223 mm), then the print window', async () => {
    await ev(() => { const c = document.querySelector('.modal input[type=checkbox]'); if (!c.checked) c.click(); [...document.querySelectorAll('.modal .xrow')].find(x => /PDF/.test(x.textContent)).click(); }); await sleep(700);
    const r = await ev(() => ({ slides: document.querySelectorAll('#print .dkppage').length, notes: [...document.querySelectorAll('#print .dkpnotespage')].map(x => x.textContent).join('|'), size: (document.querySelector('#deckPrintSize') || {}).textContent, printed: window.__printed,
      stored: document.querySelector('#print .dkppage:nth-of-type(5)') && document.querySelector('#print').textContent.includes('Zebra step') && !document.querySelector('#print').textContent.includes('CHANGED') }));
    if (!(r.slides === 3 && /Say hi to the axolotl/.test(r.notes) && /size:297mm 223mm/.test(r.size) && r.printed === 1 && r.stored)) throw new Error(JSON.stringify(r)); return true; });
  await check('After printing, the print pages are removed', async () => { await ev(() => dispatchEvent(new Event('afterprint'))); return ev(() => !document.querySelector('#print') && !document.querySelector('#deckPrintSize')); });
  let html = '';
  await check('Web page: one file, every slide in order with its title and notes; text stays text (no markup from the deck)', async () => {
    await ev(() => document.querySelector('.dkexport').click()); await sleep(200);
    await ev(() => [...document.querySelectorAll('.modal .xrow')].find(x => /Web page/.test(x.textContent)).click()); await sleep(700);
    const r = await ev(async () => { const [bl, name] = window.__dl.pop(); return { name, type: bl.type, html: await bl.text() }; });
    html = r.html;
    const sections = (html.match(/<section class="xslide"/g) || []).length, scripts = (html.match(/<script/g) || []).length;
    if (!(r.name === 'Pitch bold .html' || r.name.endsWith('.html'))) throw new Error('name ' + r.name);
    if (!(html.startsWith('<!DOCTYPE html>') && r.type === 'text/html' && sections === 3 && scripts === 1 && html.includes('&lt;script&gt;x&lt;/script&gt;') && html.includes('<title>Pitch &lt;b&gt;bold&lt;/b&gt;</title>') && html.includes('Say hi to the axolotl') && html.includes('Walrus meeting')))
      throw new Error(JSON.stringify({ sections, scripts, len: html.length })); return true; });
  await check('Web page uses the stored copies (a later change to the source is not in it)', async () => html.includes('Zebra step') && !html.includes('CHANGED'));
  await check('Web page opens on its own: slides drawn and scaled, nothing loaded from anywhere', async () => {
    const f = path.join(os.tmpdir(), 'ideaspace-export-test.html'); fs.writeFileSync(f, html);
    const v = await b.newPage(); const reqs = []; v.on('request', r => { const u = r.url(); if (!u.startsWith('file:') && !u.startsWith('data:')) reqs.push(u); });
    await v.setViewport({ width: 900, height: 800 }); await v.goto('file:///' + f.replace(/\\/g, '/')); await sleep(400);
    const r = await v.evaluate(() => { const c = document.querySelector('.xbox .dkcanvas'), box = c.parentElement.getBoundingClientRect(), cr = c.getBoundingClientRect(); return { fit: Math.abs(cr.width - box.width) < 2, map: !!document.querySelector('.mplines'), heading: document.querySelector('.xbox').innerText.includes('Welcome') }; });
    if (SHOTS) await v.screenshot({ path: path.join(SHOTS, 'deck-export-html.png') });
    await v.close(); fs.unlinkSync(f);
    if (!(r.fit && r.map && r.heading && reqs.length === 0)) throw new Error(JSON.stringify({ r, reqs })); return true; });
  await check('Search finds things in every tool: a map idea and note, an outline line, a page table cell, slide notes', async () => {
    await ev(() => setTool('board')); await sleep(300);
    const find = async q => { await ev(() => { $('#q').value = ''; $('#q').blur(); }); await p.focus('#q'); await sleep(250); await p.keyboard.type(q); await sleep(500); return ev(() => [...document.querySelectorAll('#results .res')].map(x => x.textContent)); };
    const z = await find('zebra'), qn = await find('quokka'), w = await find('walrus'), n = await find('narwhal'), a = await find('axolotl');
    await shot('search-tools.png');
    const ok = z.some(t => /Map › Plan/.test(t)) && qn.some(t => /Map › Plan/.test(t)) && w.some(t => /Outline › Week/.test(t)) && n.some(t => /Page › Guide/.test(t)) && a.some(t => /Slides › Pitch.*slide 1/.test(t));
    if (!ok) throw new Error(JSON.stringify({ z, qn, w, n, a })); return true; });
  await check('Search finds text inside slide copies too (an outline point sent to a slide)', async () => {
    await ev(() => { $('#q').value = ''; }); await p.focus('#q'); await p.keyboard.type('monday'); await sleep(500);
    return ev(() => [...document.querySelectorAll('#results .res')].some(x => /Slides › Pitch.*slide 2/.test(x.textContent))); });
  await check('A result opens the document at the match: an outline line, a page block, a slide', async () => {
    await ev(() => { $('#q').value = ''; }); await p.focus('#q'); await p.keyboard.type('walrus'); await sleep(500);
    await ev(() => [...document.querySelectorAll('#results .res')].find(x => /Outline › Week/.test(x.textContent)).click()); await sleep(800);
    const ol = await ev(() => tool === 'outline' && document.activeElement.classList.contains('oltext') && document.activeElement.value === 'Walrus meeting');
    await ev(() => { $('#q').value = ''; }); await p.focus('#q'); await p.keyboard.type('narwhal'); await sleep(500);
    await ev(() => [...document.querySelectorAll('#results .res')].find(x => /Page › Guide/.test(x.textContent)).click()); await sleep(800);
    const pg = await ev(() => tool === 'page' && document.activeElement.classList.contains('pgcell'));
    await ev(() => { $('#q').value = ''; }); await p.focus('#q'); await p.keyboard.type('monday'); await sleep(500);
    await ev(() => [...document.querySelectorAll('#results .res')].find(x => /slide 2/.test(x.textContent)).click()); await sleep(800);
    const sl = await ev(() => tool === 'slides' && DK.slide === 1);
    if (!(ol && pg && sl)) throw new Error(JSON.stringify({ ol, pg, sl })); return true; });
  await check('Search with no match says so; cards on boards are still found', async () => {
    await ev(() => setTool('board')); await sleep(300);
    await ev(() => { makeCard('note', cur, { x: 200, y: 200, text: 'Pangolin card' }); save(); });
    await ev(() => { $('#q').value = ''; }); await p.focus('#q'); await p.keyboard.type('pangolin'); await sleep(500);
    const card = await ev(() => [...document.querySelectorAll('#results .res')].some(x => /Pangolin card/.test(x.textContent)));
    await ev(() => { $('#q').value = ''; }); await p.focus('#q'); await p.keyboard.type('xyzzyq'); await sleep(500);
    const none = await ev(() => /Nothing matches “xyzzyq” on any board/.test($('#results').textContent)); // #65 wording
    return card && none; });
  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
