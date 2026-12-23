// #30: the ready-made boards, with thesis, investigation and blog post; #129: text in a filled shape can be read in both themes. Usage: node test/starter-boards.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
  await p.setRequestInterception(true); p.on('request', r => /^(http:\/\/localhost|data:|blob:)/.test(r.url()) ? r.continue() : r.abort());
  await p.evaluateOnNewDocument(() => { for (const k of ['saveme.seenHowTo', 'ideaspace.seenStart', 'ideaspace.tourDone']) localStorage.setItem(k, '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const load = async (width, height, phone) => { await p.setViewport({ width, height, isMobile: !!phone, hasTouch: !!phone }); await p.goto(APP, { waitUntil: 'load' });
    await p.waitForFunction(() => typeof started !== 'undefined' && started && S && S.cards, { timeout: 60000 }); await sleep(700); };
  const is = (ok, got) => { if (!ok) throw new Error(JSON.stringify(got)); return true; };

  await load(1300, 860); const home = await p.evaluate(() => cur);
  const ids = await p.evaluate(() => TEMPLATES.map(t => t.id));
  await check('Thesis plan, Investigation and Blog post are in the list, by name and with a line about each', async () => { await p.evaluate(() => openTemplates()); await sleep(250);
    const t = await p.evaluate(() => [...document.querySelectorAll('.modal .tcard:not(.add):not(.mine)')].map(e => [e.querySelector('b').textContent, e.querySelector('small').textContent.length > 20])); await p.keyboard.press('Escape'); await sleep(200);
    return is(['Thesis plan', 'Investigation', 'Blog post'].every(n => t.some(x => x[0] === n && x[1])), t); });
  for (const id of ids) await check(`${id}: opens as a new board, one undo step, no card on another, every text readable in dark and light`, async () => {
    await p.evaluate(async h => { openBoard(h); saveNow(); await saveChain; }, home); await sleep(250); const n0 = await p.evaluate(() => Object.keys(S.cards).length);
    await p.evaluate(i => useTemplate(TEMPLATES.find(t => t.id === i)), id); await sleep(700);
    const r = await p.evaluate(async () => {
      const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, L = c => { const m = c.match(/[\d.]+/g).map(Number); return 0.2126 * lin(m[0]) + 0.7152 * lin(m[1]) + 0.0722 * lin(m[2]); }, hex = f => 'rgb(' + [1, 3, 5].map(i => parseInt(f.slice(i, i + 2), 16)).join(',') + ')';
      const cards = children(cur), box = c => rectOf(c.id), hit = (a, b) => a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1, low = [], over = [];
      const solid = cards.filter(c => c.type !== 'frame' && !(c.type === 'shape' && !c.text));
      solid.forEach((a, i) => solid.slice(i + 1).forEach(b => { if (hit(box(a), box(b))) over.push([a, b].map(c => (c.text || c.title || c.type).slice(0, 20)).join(' × ')); }));
      const was = document.body.classList.contains('dark');
      for (const dark of [true, false]) { document.body.classList.toggle('dark', dark); await new Promise(r => setTimeout(r, 350));
        for (const c of cards.filter(c => c.type === 'shape' && c.text)) { const el = canvas().querySelector(`.card[data-id="${c.id}"] textarea`); if (!el) continue;
          const under = c.fill && c.fill !== 'none' ? c : cards.filter(o => o.type === 'shape' && o.kind !== 'text' && o.fill && o.fill !== 'none' && o.id !== c.id && hit(box(c), box(o))).pop();
          const bg = under ? hex(under.fill) : getComputedStyle(document.body).backgroundColor, a = L(getComputedStyle(el).color), b = L(bg), cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (cr < 4.5) low.push([dark ? 'dark' : 'light', c.text.slice(0, 20), +cr.toFixed(2)]); } }
      document.body.classList.toggle('dark', was); return { cards: cards.length, over, low }; });
    await p.evaluate(async () => { saveNow(); await saveChain; await undo(); }); await sleep(400); const n1 = await p.evaluate(() => Object.keys(S.cards).length);
    return is(r.cards > 5 && !r.over.length && !r.low.length && n1 === n0, { r, n0, n1 }); });
  await check('#129: light text on a dark fill, dark text on a pale one, theme colour without a fill, in both themes', async () => {
    const r = await p.evaluate(async h => { openBoard(h); const bd = makeCard('board', cur, { title: 'Fills' }); save(); openBoard(bd.id); await new Promise(r => setTimeout(r, 300)); const f = ['#264653', '#fff4bf', '#abc', 'none'], ids = f.map((x, i) => makeCard('shape', cur, { kind: 'rect', x: 60 + i * 240, y: 80, w: 200, h: 90, text: 'Text', fill: x }).id); save(); render(); const out = {};
      for (const d of [true, false]) { document.body.classList.toggle('dark', d); await new Promise(r => setTimeout(r, 350)); out[d ? 'dark' : 'light'] = ids.map(i => { const c = getComputedStyle(canvas().querySelector(`.card[data-id="${i}"] textarea`)).color.match(/\d+/g).map(Number); return c[0] > 150 ? 'pale' : 'ink'; }); } return out; }, home);
    return is(r.dark.join() === 'pale,ink,ink,pale' && r.light.join() === 'pale,ink,ink,ink', r); });

  await b.close(); let bad = 0; for (const [ok, n, d] of results) { if (!ok) bad++; console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (d ? '  →  ' + d : '')); }
  console.log(`${results.length - bad} passed, ${bad} failed.`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
