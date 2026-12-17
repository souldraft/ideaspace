// #65 (and #25): empty states with a small drawing and one action. Usage: node test/empty-states.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.setRequestInterception(true); p.on('request', r => /^(http:\/\/localhost|data:|blob:)/.test(r.url()) ? r.continue() : r.abort());
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('saveme.previews', 'off'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const art = sel => p.evaluate(sel => { const s = document.querySelector(sel + ' svg.eart'); if (!s) return null; const cs = getComputedStyle(s), acc = s.querySelector('.acc');
    return { w: Math.round(s.getBoundingClientRect().width), stroke: cs.stroke, sw: cs.strokeWidth, acc: acc && getComputedStyle(acc).stroke, anim: cs.animationName }; }, sel);
  await check('The empty Map hub shows a drawing, one sentence and a “Start an empty map” button that makes a map', async () => {
    await p.click('#viewSwitch [data-tool-tab="map"]'); await sleep(700);
    const a = await art('.tvempty'), r = await p.evaluate(() => { const e = document.querySelector('.tvempty'); if (!e) return null; const t = e.querySelector('p').textContent.trim(); return { sentences: t.split(/[.!?](\s|$)/).filter(x => x && x.trim()).length, btn: e.querySelector('.tvemptynew').textContent }; });
    if (!(a && a.w === 120 && a.sw === '1.5px' && /241, 90, 36/.test(a.acc) && a.anim === 'erise' && r && r.sentences === 1 && /Start an empty map/.test(r.btn) /* #106 */)) throw new Error(JSON.stringify({ a, r }));
    await p.click('.tvemptynew'); await sleep(900); const made = await p.evaluate(() => !document.querySelector('.tvempty') && !!document.querySelector('.mpnode'));
    await p.click('#viewSwitch [data-tool-tab="board"]'); await sleep(600); return made; });
  await check('An empty board shows a drawing, one sentence and “Add your first card”, which adds a note', async () => {
    await p.evaluate(async () => { const bd = makeCard('board', cur, { title: 'Empty test' }); save(); openBoard(bd.id); await new Promise(r => setTimeout(r, 400)); });
    const a = await art('#canvas .hint'); const btn = await p.$('#canvas .hint .hintadd');
    if (!(a && btn)) throw new Error(JSON.stringify({ a, btn: !!btn }));
    await btn.click(); await sleep(600); await p.keyboard.type('First idea'); await sleep(200); // an empty note is not kept (#7)
    const n = await p.evaluate(() => children(cur).filter(c => c.type === 'note').length); return n === 1; });
  await check('Present with no frames (#25): a friendly screen with a drawing, one sentence and “Add a frame”, which makes a frame', async () => {
    await p.evaluate(() => { document.activeElement && document.activeElement.blur(); select(null); }); await sleep(200);
    await p.click('#presentBtn'); await sleep(500);
    const r = await p.evaluate(() => { const m = document.querySelector('.modal'); return m && { title: m.querySelector('h3').textContent, art: !!m.querySelector('svg.eart'), btn: m.querySelector('.mact .btn.pri') && m.querySelector('.mact .btn.pri').textContent, whole: !!m.querySelector('.linkbtn'), presenting: !!document.querySelector('.pstage') }; });
    const deckMode = await p.evaluate(() => !!SLIDES_TOOL); // with the Slides tool, slides live in decks: the action makes a deck
    if (!(r && r.art && r.btn === (deckMode ? 'Make a deck' : 'Add a frame') && r.whole && !r.presenting)) throw new Error(JSON.stringify({ r, deckMode }));
    await p.click('.modal .mact .btn.pri'); await sleep(900);
    const f = await p.evaluate(() => ({ tool, open: !!toolDocOpen, frames: framesOf(cur).length, modal: !!document.querySelector('.modal') }));
    await p.click('#viewSwitch [data-tool-tab="board"]'); await sleep(500);
    if (!(deckMode ? f.tool === 'slides' && f.open && !f.modal : f.frames === 1 && !f.modal)) throw new Error(JSON.stringify(f)); return true; });
  await check('“Present the whole board instead” still presents', async () => {
    await p.evaluate(async () => { const bd = makeCard('board', cur, { title: 'No frames' }); save(); openBoard(bd.id); await new Promise(r => setTimeout(r, 300)); makeCard('note', bd.id, { x: 100, y: 100, text: 'hello' }); save(); render(); });
    await p.click('#presentBtn'); await sleep(400); await p.click('.modal .linkbtn'); await sleep(700);
    const on = await p.evaluate(() => !!document.querySelector('.pstage')); await p.keyboard.press('Escape'); await sleep(500); return on; });
  await check('Search for a word that exists nowhere: a drawing, one sentence and recent boards to open', async () => {
    await p.click('#q'); await p.keyboard.type('zqxwvnothing'); await sleep(400);
    const r = await p.evaluate(() => { const n = document.querySelector('#results .rnone'); return n && { art: !!n.querySelector('svg.eart'), text: n.querySelector('p').textContent, recent: n.querySelectorAll('.res').length }; });
    if (!(r && r.art && /zqxwvnothing/.test(r.text) && r.recent >= 1)) throw new Error(JSON.stringify(r));
    const before = await p.evaluate(() => cur); await p.click('#results .rnone .res'); await sleep(500); const after = await p.evaluate(() => cur); return after !== before; });
  await check('Under reduced motion the drawing does not move', async () => {
    const r = await p.evaluate(async () => { setMotionPref('reduce'); render(); const bd = makeCard('board', cur, { title: 'E2' }); save(); openBoard(bd.id); await new Promise(r => setTimeout(r, 300)); const s = document.querySelector('#canvas .hint svg.eart'); const v = s && getComputedStyle(s).animationName; setMotionPref(''); return v; });
    if (r !== 'none') throw new Error(String(r)); return true; });
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  await b.close(); process.exit(results.every(r => r[0]) ? 0 : 1);
})();
