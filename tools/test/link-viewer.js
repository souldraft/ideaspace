// #186: websites that forbid being shown inside other apps left a blank page. A YouTube video plays in YouTube's own player, a website
// that refuses shows its preview and a big “Open in browser”, others open as before. Nothing is sent that was not sent before.
// Usage: node test/link-viewer.js [appUrl] [shotDir]      (BROWSER=firefox FIREFOX=<program>: without the phone check)
const puppeteer = require('puppeteer-core'), path = require('path');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3]; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const fox = process.env.BROWSER === 'firefox';
  const b = await puppeteer.launch(fox ? { browser: 'firefox', executablePath: process.env.FIREFOX, headless: true, defaultViewport: null, args: ['--width=1300', '--height=940'] } : { executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; let asked = [], rules = {}, slow = 0; p.on('pageerror', e => errors.push(e.message));
  await p.setRequestInterception(true); p.on('request', async r => { const u = r.url();
    if (/^(http:\/\/localhost|data:|blob:)/.test(u)) return r.continue();
    if (u.startsWith('https://api.microlink.io/')) { const of = new URL(u).searchParams.get('url'); asked.push(of); await sleep(slow); return r.respond({ contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ status: 'success', data: {}, headers: rules[of] || {} }) }).catch(() => {}); }
    if (/^https:\/\/(fine|plain)\.example\.org/.test(u)) return r.respond({ contentType: 'text/html', body: '<h1>Shown</h1>' });
    r.abort(); });
  await p.evaluateOnNewDocument(() => { for (const k of ['saveme.seenHowTo', 'ideaspace.seenStart', 'ideaspace.tourDone']) localStorage.setItem(k, '1'); });
  if (!fox) await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof started !== 'undefined' && started, { timeout: 30000 }); await sleep(900);
  await p.evaluate(() => { window.__opened = []; window.open = (...a) => { __opened.push(a[0]); return null; }; });
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r === true && errors.length === n, name, JSON.stringify(r) + errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const view = () => p.evaluate(() => { const v = document.getElementById('viewer'); if (!v) return null; const f = v.querySelector('iframe'), g = v.querySelector('.vgo'), n = v.querySelector('.vnote'); return { frame: f && f.src, ref: f && f.referrerPolicy, big: g && g.textContent, h: g && g.getBoundingClientRect().height, text: v.querySelector('.vbody').textContent, pic: !!v.querySelector('.vshot'), note: n.hidden ? '' : n.textContent }; });
  const open = async (props, wait = 500) => { asked = []; await p.evaluate(x => { closeViewer(); const c = makeCard('link', cur, Object.assign({ x: 60, y: 900, pv: 1 }, x)); openViewer(c.url, c.title); }, props); await sleep(wait); return view(); };
  const shot = async n => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + '.png') }); };

  await check('A YouTube video plays in YouTube’s own player, from the second in the link; short links and Shorts too', async () => {
    const a = await open({ url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ&t=42s', title: 'A film' }), c = await open({ url: 'https://youtu.be/aqz-KE-bpKQ' }), d = await open({ url: 'https://www.youtube.com/shorts/aqz-KE-bpKQ' });
    return a.frame === 'https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ?autoplay=1&start=42' && a.ref === 'strict-origin-when-cross-origin' && !a.note && [c, d].every(x => x.frame === 'https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ?autoplay=1') || { a, c, d }; });
  await check('Google, Instagram, a YouTube channel: the preview and a big Open in browser at once, no blank page, nobody is asked', async () => {
    for (const url of ['https://www.google.com/search?q=x', 'https://www.google.co.in/', 'https://www.instagram.com/p/abc/', 'https://www.youtube.com/@channel']) { const v = await open({ url, title: 'Known', desc: 'About it' }, 300); if (v.frame || !/Open in browser/.test(v.big) || v.h < 44 || asked.length) return { url, v, asked }; } return true; });
  await check('The button opens the page in the browser; “Try it here anyway” shows the page', async () => {
    const o = await p.evaluate(() => { __opened.length = 0; document.querySelector('#viewer .vgo').click(); return __opened.slice(); }); await p.evaluate(() => document.querySelector('#viewer .linkbtn').click()); const v = await view(); return o[0] === 'https://www.youtube.com/@channel' && v.frame === 'https://www.youtube.com/@channel' && /Blank page/.test(v.note) || { o, v }; });
  await check('A website that says no in its rules: its picture, title, description and the big button', async () => {
    const PIC = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450"><rect width="800" height="450" fill="#6FB3A8"/></svg>');
    rules = { 'https://bank.example.org/': { 'X-Frame-Options': 'SAMEORIGIN' }, 'https://csp.example.org/': { 'content-security-policy': "default-src 'self'; frame-ancestors 'self'" }, 'https://fine.example.org/': { 'x-frame-options': 'DENY', 'content-security-policy': 'frame-ancestors *' } };
    const a = await open({ url: 'https://bank.example.org/', title: 'A bank', desc: 'Where the money sleeps', img: PIC }); await shot('viewer-refuses'); const c = await open({ url: 'https://csp.example.org/', title: 'Another', desc: 'x' });
    return !a.frame && a.pic && /A bank/.test(a.text) && /money sleeps/.test(a.text) && /bank\.example\.org doesn’t allow/.test(a.text) && !!a.big && !c.frame && !!c.big || { a, c }; });
  await check('A website that allows it opens as before', async () => { const v = await open({ url: 'https://fine.example.org/', title: 'Fine', desc: 'x' }); return v.frame === 'https://fine.example.org/' && !v.big || v; });
  await check('Cards saved with the extension, bookmarks, and previews switched off: the address is sent nowhere, the page opens with a short tip', async () => {
    const a = await open({ url: 'https://plain.example.org/1', title: 'Clip', desc: 'x', clipped: 1 }), n1 = asked.length, c = await open({ url: 'https://plain.example.org/2', title: 'Bookmark' }), n2 = asked.length;
    await p.evaluate(() => localStorage.setItem('saveme.previews', 'off')); const d = await open({ url: 'https://plain.example.org/3', title: 'Off', desc: 'x' }), n3 = asked.length; await p.evaluate(() => localStorage.removeItem('saveme.previews'));
    return n1 + n2 + n3 === 0 && [a, c, d].every(v => /plain\.example/.test(v.frame) && /Blank page/.test(v.note)) || { a, c, d, n1, n2, n3 }; });
  await check('No answer within five seconds: the page opens anyway; closed meanwhile, nothing comes back', async () => {
    slow = 7000; const v = await open({ url: 'https://plain.example.org/slow', title: 'Slow', desc: 'x' }, 400), w = (await sleep(5600), await view()); await open({ url: 'https://plain.example.org/slow2', title: 'Slow', desc: 'x' }, 300); await p.keyboard.press('Escape'); await sleep(5600); const z = await view(); slow = 0;
    return /Opening/.test(v.text) && !v.frame && /slow$/.test(w.frame) && z === null || { v, w, z }; });
  if (!fox) await check('On a phone the preview fits without scrolling sideways, and the button is in view', async () => { await p.setViewport({ width: 375, height: 700 }); await open({ url: 'https://www.instagram.com/p/abcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyz/', title: 'A very long title that goes on and on, with averyveryveryveryveryveryveryveryverylongword in it', desc: 'x '.repeat(190) }); await shot('viewer-phone');
    return await p.evaluate(() => { const v = document.querySelector('#viewer .vbody'), g = v.querySelector('.vgo').getBoundingClientRect(); return v.scrollWidth <= v.clientWidth && g.left >= 0 && g.right <= innerWidth && g.bottom <= innerHeight; }); });

  await b.close(); results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (ok ? '' : '  →  ' + w)));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
