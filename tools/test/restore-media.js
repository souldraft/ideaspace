// #36: picture and video cards show and stay right on a computer and a phone, and version history brings a board back. Usage: node test/restore-media.js [appUrl]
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

  const pic = () => { const c = document.createElement('canvas'); c.width = 640; c.height = 360; const x = c.getContext('2d'); x.fillStyle = '#2a9d8f'; x.fillRect(0, 0, 640, 360); return c.toDataURL('image/png'); };
  const board = src => p.evaluate(async src => { const mk = new Function('return (' + src + ')()'); openBoard((window._home = window._home || cur)); await new Promise(r => setTimeout(r, 150)); const bd = makeCard('board', cur, { title: 'Media' }); save(); openBoard(bd.id); await new Promise(r => setTimeout(r, 250));
    window._img = makeCard('image', cur, { x: 40, y: 40, w: 280, src: mk(), text: 'A caption' }).id; window._vid = makeCard('link', cur, { x: 40, y: 420, w: 300, url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', title: 'A video' }).id; window._note = makeCard('note', cur, { x: 40, y: 760, w: 240, text: 'First words' }).id;
    save(); render(); setZoom(1); $('#wrap').scrollTo(0, 0); await saveNow(); await new Promise(r => setTimeout(r, 600)); }, src);
  for (const [name, w, h, ph] of [['Computer', 1300, 860, false], ['Phone', 390, 780, true]]) {
    await load(w, h, ph); await p.evaluate(() => { window._home = null; });
    await check(`${name}: a picture keeps its shape inside its card, and a video shows a play button you can reach`, async () => { await board(pic.toString());
      const r = await p.evaluate(() => { const i = canvas().querySelector(`.card[data-id="${_img}"]`), im = i.querySelector('img').getBoundingClientRect(), c = i.getBoundingClientRect(), v = canvas().querySelector(`.card[data-id="${_vid}"]`), pl = v.querySelector('.ytplay').getBoundingClientRect(), vc = v.getBoundingClientRect(), m = document.elementFromPoint(pl.left + pl.width / 2, pl.top + pl.height / 2);
        return { ratio: im.width / im.height, inside: im.left >= c.left - 1 && im.right <= c.right + 1 && im.bottom <= c.bottom + 1, play: Math.min(pl.width, pl.height), vin: pl.left >= vc.left && pl.right <= vc.right && pl.bottom <= vc.bottom, top: !!(m && m.closest('.ytplay')) }; });
      return is(Math.abs(r.ratio - 16 / 9) < 0.05 && r.inside && r.play >= (ph ? 44 : 24) && r.vin && r.top, r); });
    await check(`${name}: "Restore this board" brings back words, the picture and a deleted card, leaves other boards alone, and can be undone`, async () => { await board(pic.toString());
      const src0 = await p.evaluate(async () => { await snapshot('for the test'); const o = S.cards[_img].src; const other = makeCard('note', _home, { text: 'Elsewhere, later', x: 900, y: 900 }); window._other = other.id; S.cards[_note].text = 'Changed words'; delete S.cards[_vid]; S.cards[_img].src = ''; save(); render(); await saveNow(); await openHistory(); return o; }); await sleep(500);
      const fit = await p.evaluate(() => { const m = [...document.querySelectorAll('.modal')].pop(), q = m.getBoundingClientRect(), bt = [...m.querySelectorAll('button')].filter(e => e.textContent === 'Restore this board'); return { n: bt.length, in: q.left >= 0 && q.right <= innerWidth + 1, h: bt[0] && bt[0].getBoundingClientRect().height, wide: m.scrollWidth <= m.clientWidth + 1 }; });
      await p.evaluate(() => [...[...document.querySelectorAll('.modal')].pop().querySelectorAll('button')].find(e => e.textContent === 'Restore this board').click()); await sleep(900);
      const st = () => p.evaluate(() => ({ note: (S.cards[_note] || {}).text, vid: !!S.cards[_vid], src: (S.cards[_img] || {}).src, other: !!S.cards[_other] })); const r = await st(); await p.evaluate(async () => { saveNow(); await saveChain; await undo(); }); await sleep(500); const u = await st();
      return is(fit.n >= 1 && fit.in && fit.wide && r.note === 'First words' && r.vid && r.src === src0 && src0.length > 50 && r.other && u.note === 'Changed words' && !u.vid, { fit, r: { ...r, src: (r.src || '').slice(0, 30) }, u: { ...u, src: (u.src || '').slice(0, 30) } }); });
  }

  await b.close(); let bad = 0; for (const [ok, n, d] of results) { if (!ok) bad++; console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (d ? '  →  ' + d : '')); }
  console.log(`${results.length - bad} passed, ${bad} failed.`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
