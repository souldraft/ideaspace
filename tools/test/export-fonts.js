// #157: an exported picture (PNG, SVG) is written in Ideaspace's own fonts. The words in the finished picture are measured and
// compared with the same words in Inter and Instrument Serif. Usage: node test/export-fonts.js [appUrl] [shotDir]
const puppeteer = require('puppeteer-core'), fs = require('fs'), path = require('path');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3], sleep = ms => new Promise(r => setTimeout(r, ms)), results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { for (const k of ['saveme.seenHowTo', 'ideaspace.seenStart', 'ideaspace.tourDone']) localStorage.setItem(k, '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof started !== 'undefined' && started && S && S.cards, { timeout: 60000 }); await sleep(600);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  await p.evaluate(async () => { window.TXT = 'aaaa eeee ssss cccc'; const bd = makeCard('board', cur, { title: 'Fonts' }); save(); openBoard(bd.id); await new Promise(r => setTimeout(r, 400));
    makeCard('todo', cur, { x: 60, y: 60, w: 420, title: TXT, items: [{ id: 'f1', t: TXT, d: false }] }); save(); render(); await new Promise(r => setTimeout(r, 400));
    // the rows of ink (the title, then the task) in a picture, right of the tick box and left of the card's label, and how wide each is
    window.__ink = c => { const k = c.width / contentBounds().w, X0 = Math.round(50 * k), W = Math.round(340 * k), d = c.getContext('2d').getImageData(X0, 0, W, c.height), dark = (x, y) => { const i = (y * W + x) * 4; return d.data[i] + d.data[i + 1] + d.data[i + 2] < 330; }, rows = [];
      let row = null; for (let y = 0; y < d.height; y++) { let l = -1, r = -1; for (let x = rows.length ? Math.round(32 * k) : 0; x < W; x++) if (dark(x, y)) { if (l < 0) l = x; r = x; } if (l < 0) { if (row) { rows.push(row); row = null; } continue; } row = row ? { l: Math.min(row.l, l), r: Math.max(row.r, r) } : { l, r }; } return rows.map(q => (q.r - q.l + 1) / k).filter(w => w > 20); };
    window.__want = (t, q, family) => { const e = document.createElement('span'); e.textContent = t; e.style.cssText = `position:fixed;left:0;top:0;white-space:pre;font:${q.fontStyle} ${q.fontWeight} ${q.fontSize} ${family};letter-spacing:${q.letterSpacing}`; document.body.append(e); const w = e.getBoundingClientRect().width; e.remove(); return w; }; // as the page draws it
    window.__rows = cv => { const ink = __ink(cv), txt = [...canvas().querySelectorAll('.card.todo textarea, .card.todo input:not([type=checkbox])')].filter(e => e.value === TXT); return txt.map((e, i) => { const q = getComputedStyle(e);
      return { family: q.fontFamily.split(',')[0].replace(/"/g, ''), got: +(ink[i] || 0).toFixed(1), own: +__want(TXT, q, q.fontFamily).toFixed(1), other: +__want(TXT, q, q.fontFamily.split(',').slice(1).join(',')).toFixed(1), rows: ink.length }; }); };
    await document.fonts.ready; });
  const right = r => { const fam = r.map(x => x.family).sort().join(); if (!(fam === 'Instrument Serif,Inter' && r.every(x => x.rows === 2 && Math.abs(x.got - x.own) < 3 && Math.abs(x.own - x.other) > 8))) throw new Error(JSON.stringify(r)); return true; };
  await check('PNG: the title is in Instrument Serif and the text in Inter, at the board’s sizes, at once (first picture after opening)', async () => right(await p.evaluate(async () => { const r = await renderBoard(3); window.__c = r.canvas; return __rows(r.canvas); })));
  if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); fs.writeFileSync(path.join(SHOTS, 'export-fonts.png'), Buffer.from((await p.evaluate(() => __c.toDataURL())).split(',')[1], 'base64')); }
  await check('SVG: the file carries its fonts, needs nothing from outside, and looks the same opened on its own', async () => { const svg = await p.evaluate(async () => (await boardSvg()).svg);
    const faces = (svg.match(/@font-face\s*{[^}]*}/g) || []), bad = faces.filter(f => !/url\("?data:font\/woff2;base64,/.test(f) || /url\((?!["']?data:)/.test(f)); if (faces.length !== 3 || bad.length) throw new Error(JSON.stringify({ n: faces.length, bad: bad.map(x => x.slice(0, 160)) }));
    return right(await p.evaluate(async svg => { const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); await im.decode(); const c = document.createElement('canvas'); c.width = im.naturalWidth * 3; c.height = im.naturalHeight * 3; const g = c.getContext('2d'); g.scale(3, 3); g.drawImage(im, 0, 0); return __rows(c); }, svg)); });
  await check('No font to be had (offline, first visit): the picture is still made', async () => p.evaluate(async () => { const f = window.fetch; EXPORT_FONTS.clear(); window.fetch = (u, o) => /woff2/.test(String(u)) ? Promise.reject(new Error('offline')) : f(u, o); try { const r = await renderBoard(1); return r.canvas.width > 100 && EXPORT_FONTS.size === 0; } finally { window.fetch = f; } }));
  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`); process.exit(results.every(r => r[0]) ? 0 : 1);
})();
