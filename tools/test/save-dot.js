// #78: the save dot in the status pill: red when not saved, green-grey with a time when saved, a short pulse on a slow save. Usage: node test/save-dot.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards && !document.querySelector('#fileChip').hidden, { timeout: 30000 }); await sleep(800);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ev = (f, ...a) => p.evaluate(f, ...a), edit = t => ev(t => addCard('note', 0, 0, { text: t }, { centre: true }), t);
  const token = v => ev(v => { const e = document.createElement('i'); e.style.backgroundColor = `var(${v})`; document.body.append(e); const c = getComputedStyle(e).backgroundColor; e.remove(); return c; }, v);
  const dot = () => ev(() => { const c = $('#fileChip'), d = c.querySelector('.fdot'); return { cls: c.className, bg: getComputedStyle(d).backgroundColor, title: c.title, anims: d.getAnimations().map(a => a.effect.getTiming().iterations * a.effect.getTiming().duration) }; });
  await ev(() => { window.__realSave = store.save; });
  await check('Storage fails: the dot turns red (as the Not saved banner) and the tooltip says Not saved', async () => {
    await ev(() => { store.save = async () => { throw new DOMException('full', 'QuotaExceededError'); }; }); await edit('while full'); await sleep(900);
    const d = await dot(), banner = await ev(() => !!$('#saveBanner'));
    if (!(banner && /sv-error/.test(d.cls) && d.bg === await token('--c-danger') && /^Not saved/.test(d.title))) throw new Error(JSON.stringify(d)); return true; });
  await check('Storage works again: the dot is the saved green-grey and the tooltip has the time (Saved · hh:mm)', async () => {
    await ev(() => { store.save = window.__realSave; }); await edit('after'); await sleep(900);
    const d = await dot();
    if (!(/sv-saved/.test(d.cls) && !/sv-error/.test(d.cls) && d.bg === await token('--c-field-border') && /^Saved · \d{1,2}:\d{2}/.test(d.title))) throw new Error(JSON.stringify(d)); return true; });
  await check('A quick save shows no pulse', async () => { await edit('quick'); await sleep(450); const d = await dot(); if (d.anims.length || /sv-saving/.test(d.cls)) throw new Error(JSON.stringify(d)); return true; });
  await check('A slow save: the dot pulses softly (opacity, 2 seconds at most), then stops when the save is done', async () => {
    await ev(() => { store.save = async (...a) => { await new Promise(r => setTimeout(r, 2200)); return window.__realSave.apply(store, a); }; }); await edit('slow'); await sleep(1500);
    const during = await dot(), kf = await ev(() => Object.keys($('#fileChip .fdot').getAnimations()[0].effect.getKeyframes()[1]).filter(k => !['offset', 'easing', 'composite', 'computedOffset'].includes(k)).join());
    await sleep(1800); const after = await dot(); await ev(() => { store.save = window.__realSave; });
    if (!(during.anims.length === 1 && during.anims[0] <= 2000 && kf === 'opacity' && /sv-saving/.test(during.cls) && !after.anims.length && !/sv-saving/.test(after.cls))) throw new Error(JSON.stringify({ during, kf, after })); return true; });
  await check('Reduced motion: a slow save shows a steady amber dot, no pulse', async () => {
    await ev(() => { setMotionPref('reduce'); store.save = async (...a) => { await new Promise(r => setTimeout(r, 2000)); return window.__realSave.apply(store, a); }; }); await edit('slow calm'); await sleep(1400);
    const d = await dot(); await sleep(1500); await ev(() => { store.save = window.__realSave; setMotionPref('device'); });
    if (!(d.anims.length === 0 && /sv-saving/.test(d.cls) && d.bg === 'rgb(224, 161, 0)')) throw new Error(JSON.stringify(d)); return true; });
  await check('The save menu shows the last backup time', async () => {
    await p.click('#fileChip'); await sleep(300); const none = await ev(() => (document.querySelector('.fmenu .fmbk') || {}).textContent || '');
    await p.keyboard.press('Escape'); await sleep(200);
    await ev(() => markExported(topBoardOf(cur) || cur)); await p.click('#fileChip'); await sleep(300);
    const some = await ev(() => (document.querySelector('.fmenu .fmbk') || {}).textContent || ''); await p.keyboard.press('Escape');
    if (!(/No backup/.test(none) && /^Last backup: .*\d{1,2}:\d{2}/.test(some))) throw new Error(JSON.stringify({ none, some })); return true; });
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  await b.close(); process.exit(results.every(r => r[0]) ? 0 : 1);
})();
