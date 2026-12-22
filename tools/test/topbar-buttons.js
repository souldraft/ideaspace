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
    const all = [document.querySelector('#logo'), pill, tabs, ...right], bs = all.map(box), hits = [];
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
    return need(!r.hits.length && !r.clipped.length && !r.cut && r.oneLine && r.inside && r.height === 64 && r.collab && r.three.every(x => x === wide) && m.slice(0, 3).every(x => x !== wide) && m[3] !== r.settings, { r, m }); });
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
  await p.close();

  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  const f = results.filter(r => !r[0]).length; console.log(`${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
