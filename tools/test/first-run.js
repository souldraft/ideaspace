// #107: a calm first run. Fresh storage: the start screen leads with New board (no warning box), the chip says
// "Saved here", and the 1-minute tour shows 3 coach marks on real controls; Skip ends it for good; How to use restarts it.
// Usage: node test/first-run.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('ideaspace.checkUpdates', '0'); }); // fresh otherwise: no seenStart / seenHowTo
  await p.setViewport({ width: 1366, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof started !== 'undefined' && started && S && S.cards, { timeout: 60000 }); await sleep(900);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ev = (f, ...a) => p.evaluate(f, ...a);
  const warm = c => { const m = c.match(/rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?/); if (!m || (m[4] != null && +m[4] < .1)) return false; const [r, g, bl] = [+m[1], +m[2], +m[3]];
    return (r > 200 && g > 70 && g < 125 && bl < 70) /* ember */ || [[255, 246, 236], [243, 220, 196], [47, 38, 32], [74, 58, 44]].some(([a, b2, c2]) => r === a && g === b2 && bl === c2) /* the old warning box (#fff6ec / #f3dcc4, dark #2f2620 / #4a3a2c) */; };
  await check('Fresh start: the start screen’s first focusable button is “New board”; the storage note is one quiet line; nothing in warning colours', async () => {
    await p.waitForSelector('#startScreen', { timeout: 5000 });
    const r = await ev(() => { const s = $('#startScreen'), f = [...s.querySelectorAll('button, a[href], input, select, textarea, [tabindex]')].find(e => e.getClientRects().length && !e.disabled);
      const cols = [...s.querySelectorAll('*')].flatMap(e => { const cs = getComputedStyle(e); return e.closest('.btn.pri') ? [] : [cs.backgroundColor, cs.borderTopColor]; });
      return { first: f && f.textContent.trim(), focused: document.activeElement && document.activeElement.textContent.trim(), quiet: (s.querySelector('.stquiet') || {}).textContent, box: !!s.querySelector('.stnote'), cols, btns: [...s.querySelectorAll('.stbtns .btn')].map(x => x.textContent.trim()) }; });
    const bad = r.cols.filter(warm);
    if (!(/New board/.test(r.first) && /New board/.test(r.focused) && /^Saved in this browser\. Download a backup any time in Settings\.$/.test(r.quiet) && !r.box && !bad.length && r.btns.join('|') === '＋ New board|Open a file|Take the 1-minute tour')) throw new Error(JSON.stringify({ ...r, cols: undefined, bad })); return true; });
  await check('The top bar chip says “Saved here” and its tooltip explains where', async () => {
    const r = await ev(() => ({ t: $('#fileChip').textContent.trim(), title: $('#fileChip').title }));
    if (!(r.t === 'Saved here' && /this browser/.test(r.title))) throw new Error(JSON.stringify(r)); return true; });
  const stepInfo = () => ev(() => { const c = document.querySelector('.coach'); if (!c) return null; const ring = document.querySelector('.tourring'), rr = ring && ring.getBoundingClientRect(), cr = c.getBoundingClientRect();
    return { title: c.querySelector('#coachT').textContent, ring: ring ? (ring.dataset.tool || ring.dataset.toolTab || ring.className.toString()) : null, visible: !!rr && rr.width > 0 && rr.height > 0 && rr.top >= 0 && rr.bottom <= innerHeight && rr.left >= 0 && rr.right <= innerWidth,
      w: Math.round(cr.width), inView: cr.top >= 0 && cr.bottom <= innerHeight && cr.left >= 0 && cr.right <= innerWidth, focus: document.activeElement && document.activeElement.textContent.trim() }; });
  await check('“Take the 1-minute tour”: 3 coach marks in order, each on a real, visible control (Note tool, a card’s ⊕, Slides)', async () => {
    await p.click('#startScreen .sttour'); await sleep(700);
    const s = [];
    for (let i = 0; i < 3; i++) { s.push(await stepInfo()); if (i < 2) { await p.click('.coach .cnext'); await sleep(450); } }
    const ok = s.every(x => x && x.visible && x.inView && x.w <= 240) && /Add a note/.test(s[0].title) && s[0].ring === 'note' && /⊕/.test(s[1].title) && /cnh/.test(s[1].ring) && /slides/i.test(s[2].title) && s[2].ring === 'slides' && s[0].focus === 'Next';
    if (!ok) throw new Error(JSON.stringify(s)); return true; });
  await check('Back goes to the previous step; Done on the last step closes it and removes the ring', async () => {
    await p.click('.coach .cback'); await sleep(350); const back = (await stepInfo()).title;
    await p.click('.coach .cnext'); await sleep(350); await p.click('.coach .cnext'); await sleep(350);
    const r = await ev(() => ({ coach: !!document.querySelector('.coach'), ring: !!document.querySelector('.tourring') }));
    if (!(/⊕/.test(back) && !r.coach && !r.ring)) throw new Error(JSON.stringify({ back, r })); return true; });
  await check('Skip closes it and sets the flag; after a reload neither the start screen nor the tour comes back', async () => {
    await ev(() => startTour()); await sleep(500); await p.click('.coach .cskip'); await sleep(300);
    const flag = await ev(() => localStorage.getItem('ideaspace.tourDone'));
    await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => typeof started !== 'undefined' && started, { timeout: 60000 }); await sleep(1500);
    const r = await ev(() => ({ coach: !!document.querySelector('.coach'), start: !!document.querySelector('#startScreen') }));
    if (!(flag === '1' && !r.coach && !r.start)) throw new Error(JSON.stringify({ flag, r })); return true; });
  await check('··· → How to use starts the tour again; Esc closes it; its last step offers the full tips', async () => {
    await ev(() => $('#howBtn').click()); await sleep(600); const on = (await stepInfo()) || {};
    await p.keyboard.press('Escape'); await sleep(250); const gone = await ev(() => !document.querySelector('.coach'));
    await ev(() => startTour()); await sleep(400); await p.click('.coach .cnext'); await sleep(350); await p.click('.coach .cnext'); await sleep(350);
    await p.click('.coach .comore'); await sleep(400); const tips = await ev(() => !!document.querySelector('.modal') && /How to use Ideaspace/.test(document.querySelector('.modal').textContent));
    await ev(() => { const m = document.querySelector('.modal-bg'); m && m.remove(); });
    if (!(/Add a note/.test(on.title || '') && gone && tips)) throw new Error(JSON.stringify({ on, gone, tips })); return true; });
  await check('Reduced motion: the coach mark and the ring appear without animation', async () => {
    await ev(() => setMotionPref('reduce')); await ev(() => startTour()); await sleep(60);
    const r = await ev(() => ({ anims: document.querySelector('.coach').getAnimations().filter(a => a.playState === 'running' && (a.effect.getTiming().duration || 0) > 140).length, ring: getComputedStyle(document.querySelector('.tourring')).animationName }));
    await ev(() => { endTour(true); setMotionPref('device'); });
    if (!(r.anims === 0 && r.ring === 'none')) throw new Error(JSON.stringify(r)); return true; });
  await check('The welcome note is three lines', async () => {
    const t = await ev(() => { const n = Object.values(S.cards).find(c => c.type === 'note' && /Welcome to Ideaspace/.test(c.text || '')); return n && n.text; });
    if (!(t && t.split('\n').length === 3)) throw new Error(JSON.stringify(t)); return true; });
  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
