// #61: placeholders, scrollbars and the floating islands. Usage: node test/islands.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
const lum = ([r, g, b]) => { const f = c => { c /= 255; return c <= .03928 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const check = async (name, fn) => { try { const r = await fn(); results.push([r !== false, name, '']); } catch (e) { results.push([false, name, e.message]); } };
  for (const theme of ['light', 'dark']) {
    const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
    await p.setRequestInterception(true); p.on('request', r => /^(http:\/\/localhost|data:|blob:)/.test(r.url()) ? r.continue() : r.abort());
    await p.evaluateOnNewDocument(t => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.previews', 'off'); localStorage.setItem('ideaspace.theme', t); }, theme);
    await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
    await check(`${theme}: an empty note's placeholder is italic, lighter than its text, and at least 4.5:1 on the card`, async () => {
      const id = await p.evaluate(() => { const c = makeCard('note', cur, { x: 2600, y: 300, text: '' }); save(); render(); return c.id; }); await sleep(300);
      const r = await p.evaluate(id => {
        const card = document.querySelector(`.card[data-id="${id}"]`), f = card.querySelector('textarea, input, [placeholder]'); if (!f) return { none: true };
        const ph = getComputedStyle(f, '::placeholder'), cs = getComputedStyle(f);
        // the paint colour: draw the placeholder colour over the card's background in a canvas
        const cv = document.createElement('canvas'); cv.width = cv.height = 1; const x = cv.getContext('2d');
        let bgEl = f, bg; while (bgEl) { bg = getComputedStyle(bgEl).backgroundColor; if (!/rgba\(0, 0, 0, 0\)|transparent/.test(bg)) break; bgEl = bgEl.parentElement; }
        x.fillStyle = bg; x.fillRect(0, 0, 1, 1); const B = [...x.getImageData(0, 0, 1, 1).data].slice(0, 3);
        x.fillStyle = ph.color; x.fillRect(0, 0, 1, 1); const P = [...x.getImageData(0, 0, 1, 1).data].slice(0, 3);
        x.fillStyle = bg; x.fillRect(0, 0, 1, 1); x.fillStyle = cs.color; x.fillRect(0, 0, 1, 1); const T = [...x.getImageData(0, 0, 1, 1).data].slice(0, 3);
        return { style: ph.fontStyle, ph: ph.color, text: cs.color, B, P, T, tag: f.tagName, has: f.getAttribute('placeholder') };
      }, id);
      if (r.none) throw new Error('no placeholder field');
      const c = contrast(r.P, r.B), ct = contrast(r.T, r.B);
      if (!(r.style === 'italic' && c >= 4.5 && c < ct)) throw new Error(JSON.stringify({ ...r, c: c.toFixed(2), ct: ct.toFixed(2) })); return true; });
    await check(`${theme}: the rail, zoom pill, spaces bar and minimap share one look (background, shadow, border colour)`, async () => {
      const r = await p.evaluate(() => ['#tools', '#zoompill', '#bottombar', '#minimap'].map(s => { const e = document.querySelector(s); if (!e || getComputedStyle(e).display === 'none') return null; const cs = getComputedStyle(e); return { s, bg: cs.backgroundColor, sh: cs.boxShadow, bc: cs.borderTopColor, bw: cs.borderTopWidth, h: Math.round(e.getBoundingClientRect().height), rad: cs.borderTopLeftRadius }; }).filter(Boolean));
      const same = k => new Set(r.map(x => x[k])).size === 1;
      const pills = r.filter(x => x.s === '#zoompill' || x.s === '#bottombar');
      if (!(r.length === 4 && same('bg') && same('sh') && same('bc') && r.every(x => x.bw === '1px') && pills.every(x => x.h === 40 && parseFloat(x.rad) >= 20))) throw new Error(JSON.stringify(r)); return true; });
    await check(`${theme}: scrollbars are thin and warm (ink at 20%, transparent track)`, async () => {
      const r = await p.evaluate(() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:0;top:0;width:100px;height:50px;overflow:auto'; document.body.appendChild(d); const cs = getComputedStyle(d), out = { w: cs.scrollbarWidth, c: cs.scrollbarColor }; d.remove(); return out; });
      const want = theme === 'dark' ? 'rgba(243, 236, 223, 0.2) rgba(0, 0, 0, 0)' : 'rgba(20, 17, 15, 0.2) rgba(0, 0, 0, 0)';
      if (!(r.w === 'thin' && r.c === want)) throw new Error(JSON.stringify(r)); return true; });
    await check(`${theme}: no page errors`, () => errors.length === 0 || (() => { throw new Error(errors.join(' | ')); })());
    await p.close();
  }
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  await b.close(); process.exit(results.every(r => r[0]) ? 0 : 1);
})();
