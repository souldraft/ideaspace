// #57: a quieter top bar. One status pill [● save place | inbox count], each part with its own click; nothing in it is
// cut off at any width; where there is no room for all the words, only the dot and the count show (words in the tooltip). #123 (VISION 6, v1.2): How to
// use, GitHub and Support are in the bar on wide screens and in the ··· menu on narrow ones; Collaborate has no orange outline unless live.
// Usage: node test/quiet-bar.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.setRequestInterception(true); p.on('request', r => /^(http:\/\/localhost|data:|blob:)/.test(r.url()) ? r.continue() : r.abort());
  let tabs = 0; b.on('targetcreated', t => { if (t.type() === 'page') tabs++; });
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.previews', 'off'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const pill = () => p.evaluate(() => { const s = document.querySelector('#statusPill'), r = s.getBoundingClientRect(), L = document.querySelector('header .tbleft').getBoundingClientRect(), tabs = document.querySelector('#viewSwitch').getBoundingClientRect();
    const parts = [...s.querySelectorAll('.pill')].filter(x => !x.hidden && getComputedStyle(x).display !== 'none').map(x => { const b = x.getBoundingClientRect(), hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); const vis = [...x.childNodes].filter(n => !(n.classList && n.classList.contains('ulabel'))).map(n => n.nodeType === 3 ? n.textContent : getComputedStyle(n).display === 'none' ? '' : n.textContent).join('').trim(); return { id: x.id, text: vis, whole: x.scrollWidth <= x.clientWidth + 1, seen: !!(hit && x.contains(hit)), tip: x.title }; });
    const sameRow = tabs.top < L.bottom; return { right: Math.round(r.right), room: Math.round(sameRow ? Math.min(L.right, tabs.left) : L.right), whole: s.scrollWidth <= s.clientWidth + 1, parts }; });
  // #174: with “Tip the developer” in the bar, the words show where there is room for all of them (on a board from 1361 to 1460, and from 1741 px); elsewhere the dot, with the words in the tooltip
  for (const [w, where, words] of [[1800, 'home', true], [1400, 'home', false], [1300, 'home', false], [1000, 'home', false], [1000, 'a board', false], [1300, 'a board', false], [1400, 'a board', true], [1800, 'a board', true]]) await check(`${w} px, ${where}: the status pill shows ${words ? '“Saved here”' : 'the dot (the words in its tooltip)'} and the Unsorted count, whole and clickable, left of the tabs`, async () => {
    await p.setViewport({ width: w, height: 860 }); if (where === 'a board' && await p.evaluate(() => cur === 'home')) await p.evaluate(() => { const bd = makeCard('board', cur, { x: 3000, y: 3000, title: 'Quarterly planning board' }); save(); openBoard(bd.id); }); await sleep(600);
    const r = await pill();
    if (!(r.whole && r.right <= r.room && r.parts.length === 2 && r.parts.every(x => x.whole && x.seen) && (words ? /Saved here/.test(r.parts[0].text) : r.parts[0].text === '') && /Saved here: in this browser/.test(r.parts[0].tip) && /^\d+$/.test(r.parts[1].text) && /Unsorted: \d+ thing/.test(r.parts[1].tip))) throw new Error(JSON.stringify(r)); return true; });
  await check('Clicking the left part opens the save menu; the right part opens the Unsorted board', async () => {
    await p.setViewport({ width: 1300, height: 860 }); await sleep(300);
    await p.click('#fileChip'); await sleep(300); const menu = await p.evaluate(() => !!document.querySelector('.fmh')); await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelectorAll('.pop').forEach(x => x.remove())); await sleep(150);
    await p.click('#unsortedBtn'); await sleep(500); const at = await p.evaluate(() => cur);
    await p.evaluate(() => openBoard('home')); await sleep(400);
    if (!(menu && at === 'unsorted')) throw new Error(JSON.stringify({ menu, at })); return true; });
  await check('800 px and phone width: only the dot and the count show; the words are in the tooltip', async () => {
    const out = [];
    for (const w of [800, 390]) { await p.setViewport({ width: w, height: 820 }); await sleep(400); out.push(await pill()); }
    await p.setViewport({ width: 1300, height: 860 }); await sleep(300);
    const ok = out.every(r => r.parts.length === 2 && r.parts[0].text === '' && /Saved here: in this browser/.test(r.parts[0].tip) && /^\d+$/.test(r.parts[1].text) && r.parts.every(x => x.seen));
    if (!ok) throw new Error(JSON.stringify(out)); return true; });
  await check('How to use, GitHub and Support are in the bar at 1300 px (#123); at 1000 and 390 px they are in the ··· menu instead, and work', async () => {
    const hidden = [];
    for (const w of [1300, 1000, 390]) { await p.setViewport({ width: w, height: 820 }); await sleep(250); hidden.push(await p.evaluate(() => ['howTop', 'ghTop', 'supportTop'].every(i => getComputedStyle(document.getElementById(i)).display === 'none'))); }
    await p.setViewport({ width: 1000, height: 860 }); await sleep(250);
    await p.click('#moreBtn'); await sleep(200);
    const items = await p.evaluate(() => ['howBtn', 'ghBtn', 'supportBtn'].map(i => { const e = document.getElementById(i); return e && getComputedStyle(e).display !== 'none' && e.offsetParent !== null; }));
    await p.click('#howBtn'); await sleep(400); const how = await p.evaluate(() => !!document.querySelector('.coach')); // #107: How to use starts the tour await p.keyboard.press('Escape'); await sleep(200);
    await p.click('#moreBtn'); await sleep(200); await p.click('#supportBtn'); await sleep(300); const sup = await p.evaluate(() => !!document.querySelector('.modal')); await p.keyboard.press('Escape'); await sleep(200);
    await p.setViewport({ width: 1300, height: 860 }); await sleep(250);
    if (!(!hidden[0] && hidden[1] && hidden[2] && items.every(Boolean) && how && sup)) throw new Error(JSON.stringify({ hidden, items, how, sup })); return true; });
  await check('Collaborate has no orange outline or orange icon when not live', async () => {
    const r = await p.evaluate(() => { const c = getComputedStyle(document.querySelector('#collabBtn')); return { shadow: c.boxShadow, color: c.color }; });
    if (/241, 90, 36|184, 67, 26/.test(r.shadow + r.color)) throw new Error(JSON.stringify(r)); return true; });

  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  await b.close(); process.exit(results.every(r => r[0]) ? 0 : 1);
})();
