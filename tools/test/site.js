// #118: the website as a scroll story. Serve the repo root (python -m http.server 8765) and run:
//   node test/site.js http://localhost:8765/
// Compares the page with the one at the tag before-website-story (bookmarklet, link targets); the donate part changed on purpose in #174.
const puppeteer = require('puppeteer-core');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const SITE = (process.argv[2] || 'http://localhost:8765/').replace(/\/?$/, '/');
const ROOT = path.resolve(__dirname, '..', '..');
const OLD = execFileSync('git', ['-C', ROOT, 'show', 'before-website-story:index.html']).toString('utf8');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
const check = async (name, fn) => { try { const r = await fn(); results.push([r !== false, name, r === false ? '' : '']); } catch (e) { results.push([false, name, e.message]); } };
const fail = (msg, x) => { throw new Error(msg + (x === undefined ? '' : ' ' + JSON.stringify(x).slice(0, 600))); };

(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const open = async ({ width = 1366, height = 800, reduce = false, old = false, track = null } = {}) => {
    const ctx = b.createBrowserContext ? await b.createBrowserContext() : await b.createIncognitoBrowserContext();
    const p = await ctx.newPage(); const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.setRequestInterception(true);
    p.on('request', r => {
      const u = r.url(); if (track) track.push(u);
      if (old && u === SITE + '?old') return r.respond({ status: 200, contentType: 'text/html; charset=utf-8', body: OLD });
      if (u.startsWith('http://localhost') || /^(data|blob):/.test(u)) r.continue(); else r.abort();
    });
    await p.setViewport({ width, height });
    if (reduce) await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await p.goto(SITE + (old ? '?old' : ''), { waitUntil: 'load' }); await sleep(500);
    return { p, ctx, errors };
  };
  const scrollThrough = async (p, step = 300) => { const H = await p.evaluate(() => document.documentElement.scrollHeight); for (let y = 0; y <= H; y += step) { await p.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y); await sleep(60); } };

  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  await check('1. No picture, source or poster points to the old docs/screenshot-*.png files', () => {
    const bad = html.match(/(src|srcset|poster)="[^"]*docs\/screenshot-[^"]*"/g); if (bad) fail('old screenshots:', bad); });

  const oldP = await open({ old: true }), newP = await open();
  const snap = p => p.evaluate(() => {
    const bm = document.getElementById('bmk');
    return { bm: bm && bm.href,
      links: [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')), ids: [...document.querySelectorAll('[id]')].map(e => e.id) };
  });
  const o = await snap(oldP.p), n = await snap(newP.p);
  await check('2. The 📌 Ideaspace bookmarklet href is byte-for-byte the same as at before-website-story', () => { if (!o.bm || o.bm !== n.bm) fail('differs', { old: (o.bm || '').length, new: (n.bm || '').length }); if (!o.bm.startsWith('javascript:')) fail('not a bookmarklet'); });
  await check('3. #174: the donate section has a QR code and no amounts, no tick box and no buttons to choose from; its script comes from this site', async () => {
    const track = [], t = await open({ track }); await t.p.evaluate(() => document.getElementById('donate').scrollIntoView({ block: 'center', behavior: 'instant' })); await t.p.waitForSelector('#donate #qr svg path', { timeout: 8000 }).catch(() => {});
    const d = await t.p.evaluate(() => { const e = document.getElementById('donate'), q = e.querySelector('#qr svg'); return { text: e.innerText.replace(/\s+/g, ' ').trim(), qr: !!q && q.getBoundingClientRect().width >= 140, fields: e.querySelectorAll('input, select, textarea, button').length, stays: /stays exactly the same whether you donate or not/.test(e.innerText), voluntary: /voluntary/.test(e.innerText) && /refundable/.test(e.innerText) }; });
    const errs = t.errors.slice(); await t.ctx.close(); const ext = track.filter(u => !u.startsWith(SITE) && !/^(data|blob):/.test(u));
    if (!d.qr || d.fields || /₹|\b(20|50|100|200|300)\b|amount/i.test(d.text) || !d.stays || !d.voluntary || ext.length || errs.length) fail('', { d, ext, errs }); });
  await check('4. Every link target from the old page is still on the new page (in-page anchors still resolve)', () => {
    const moved = { 'https://github.com/souldraft/ideaspace/releases/latest/download/ideaspace-extension.zip': 'site/download/ideaspace-extension.zip' }; // #138
    const miss = [...new Set(o.links)].map(h => moved[h] || h).filter(h => h.startsWith('#') ? h !== '#' && !n.ids.includes(h.slice(1)) : !n.links.includes(h)); if (miss.length) fail('missing', miss); });
  await check('Links and files work at the domain root: no path starts with “/”, every local link and file answers 200', async () => {
    const urls = await newP.p.evaluate(() => [...document.querySelectorAll('a[href],img[src],source[srcset],link[href],script[src],video[data-clip]')].map(e => e.getAttribute('href') || e.getAttribute('src') || e.getAttribute('srcset') || e.dataset.clip + '-1280.mp4'));
    const local = [...new Set(urls)].filter(u => !/^(https?:|javascript:|mailto:|#|data:)/.test(u));
    const rooted = local.filter(u => u.startsWith('/')); if (rooted.length) fail('absolute paths', rooted);
    const bad = []; for (const u of local) { const r = await newP.p.evaluate(async u => (await fetch(u, { method: 'HEAD' })).status, u.split('#')[0]); if (r !== 200) bad.push(u + ' ' + r); } if (bad.length) fail('broken', bad); });
  await check('brand/site.js is under 8 KB and the page makes no request outside this site while you scroll', async () => {
    const size = fs.statSync(path.join(ROOT, 'brand/site.js')).size; if (size >= 8192) fail('site.js bytes', size);
    const track = []; const t = await open({ track }); await scrollThrough(t.p); await sleep(500); await t.ctx.close();
    const ext = track.filter(u => !u.startsWith(SITE) && !/^(data|blob):/.test(u)); if (ext.length) fail('external', ext); });
  await check('Text contrast: body, muted and card text pass 4.5:1 on their backgrounds', () => newP.p.evaluate(() => {
    const rgb = s => (s.match(/[\d.]+/g) || []).map(Number), lum = ([r, g, b]) => { const f = c => (c /= 255) <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
    const bgOf = e => { for (; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length >= 3 && (c[3] === undefined || c[3] > .5)) return c; } return [20, 17, 15]; };
    const bad = [];
    for (const e of document.querySelectorAll('main p, main li, main h1, main h2, main h3, main summary, footer span, footer a, nav a.l, .lead, .small')) {
      if (!e.offsetParent || !e.textContent.trim()) continue; const cs = getComputedStyle(e); const fg = rgb(cs.color), bg = bgOf(e);
      const L1 = lum(fg), L2 = lum(bg), ratio = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05), big = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.66 && +cs.fontWeight >= 700);
      if (ratio < (big ? 3 : 4.5)) bad.push(e.tagName + ' “' + e.textContent.trim().slice(0, 30) + '” ' + ratio.toFixed(2));
    }
    return bad.length ? (() => { throw new Error(bad.slice(0, 8).join(' | ')); })() : true; }));
  await oldP.ctx.close(); await newP.ctx.close();

  await check('5. At 1366 wide with motion on: scrolling through the Edit scene changes the zoomed card’s transform, and its stage stays at top 0 while pinned', async () => {
    const { p, ctx } = await open();
    const at = async f => { await p.evaluate(f => { const s = document.querySelector('.scene.edit'), top = scrollY + s.getBoundingClientRect().top; scrollTo({ top: top + (s.offsetHeight - innerHeight) * f, behavior: 'instant' }); }, f); await sleep(400);
      return p.evaluate(() => { const s = document.querySelector('.scene.edit .stage'); return { t: getComputedStyle(document.querySelector('.edit .zoom')).transform, top: Math.round(s.getBoundingClientRect().top), pos: getComputedStyle(s).position }; }); };
    const a = await at(0.05), c = await at(0.9); await ctx.close();
    if (a.t === c.t || c.t === 'none') fail('transform did not change', { a, c }); if (a.pos !== 'sticky' || a.top !== 0 || c.top !== 0) fail('not pinned at top 0', { a, c }); });

  await check('6. With prefers-reduced-motion: no running animation after scrolling to the bottom, no clip playing, every scene transform is none', async () => {
    const { p, ctx } = await open({ reduce: true }); await scrollThrough(p); await sleep(700);
    const r = await p.evaluate(() => ({ still: document.documentElement.classList.contains('still'),
      running: document.getAnimations().filter(a => a.playState === 'running').map(a => a.animationName || a.transitionProperty || 'x'),
      playing: [...document.querySelectorAll('video')].filter(v => !v.paused).length,
      moved: [...document.querySelectorAll('.scene .frame, .scene .zoom, .scene .layer, .scene .stage')].filter(e => getComputedStyle(e).transform !== 'none').length,
      sticky: [...document.querySelectorAll('.scene *')].filter(e => getComputedStyle(e).position === 'sticky').length }));
    await ctx.close(); if (!r.still || r.running.length || r.playing || r.moved || r.sticky) fail('', r); });

  await check('7. At 390 wide: no sideways scroll, nothing sticky in the scenes, and the 720-wide pictures are the ones loaded', async () => {
    const { p, ctx } = await open({ width: 390, height: 844 }); await scrollThrough(p, 400); await sleep(800);
    const r = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
      sticky: [...document.querySelectorAll('.scene *')].filter(e => getComputedStyle(e).position === 'sticky').length,
      imgs: [...document.querySelectorAll('main picture img')].filter(i => i.currentSrc).map(i => i.currentSrc.split('/').pop()) }));
    await ctx.close();
    if (r.sw !== r.cw || r.sticky || !r.imgs.length || r.imgs.some(s => !/-720\./.test(s))) fail('', r); });

  await check('8. Every clip is muted, inline, has a poster, and is paused when scrolled off screen', async () => {
    const { p, ctx } = await open(); const tags = await p.evaluate(() => [...document.querySelectorAll('video')].map(v => ({ m: v.muted && v.hasAttribute('muted'), i: v.hasAttribute('playsinline'), p: !!v.getAttribute('poster'), l: v.loop, pre: v.getAttribute('preload') })));
    const v1 = await p.evaluate(() => { const v = document.querySelector('.collect video'); const s = document.querySelector('.scene.collect'), top = scrollY + s.getBoundingClientRect().top; scrollTo({ top: top + (s.offsetHeight - innerHeight) / 2, behavior: 'instant' }); return true; }); await sleep(1500);
    const playing = await p.evaluate(() => !document.querySelector('.collect video').paused);
    await p.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })); await sleep(800);
    const after = await p.evaluate(() => [...document.querySelectorAll('video')].filter(v => !v.paused).length); await ctx.close();
    if (!tags.length || tags.some(t => !t.m || !t.i || !t.p || t.pre !== 'none')) fail('attributes', tags); if (!playing) fail('the Collect clip did not play when on screen'); if (after) fail('still playing off screen', after); });

  await check('9. Layout shift stays under 0.05 while scrolling top to bottom', async () => {
    const { p, ctx } = await open();
    await p.evaluate(() => { window.__cls = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); });
    await scrollThrough(p, 250); await sleep(500); const cls = await p.evaluate(() => window.__cls); await ctx.close(); if (!(cls < 0.05)) fail('CLS', cls); });

  await check('10. brand/tokens.css matches the tokens in app/css/skin.css (run node tools/site-tokens.js if not)', () => {
    const props = (css, sel) => { const i = css.replace(/\r/g, '').indexOf('\n' + sel + '{'); const j = css.indexOf('}', i); return Object.fromEntries([...css.slice(i, j).matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(m => [m[1], m[2].trim()])); };
    const skin = fs.readFileSync(path.join(ROOT, 'app/css/skin.css'), 'utf8'), tok = '\n' + fs.readFileSync(path.join(ROOT, 'brand/tokens.css'), 'utf8');
    const diff = [];
    for (const sel of [':root', 'body.dark']) { const a = props('\n' + skin, sel), t = props(tok, sel); for (const k of new Set([...Object.keys(a), ...Object.keys(t)])) if (a[k] !== t[k]) diff.push(`${sel} ${k}: app ${a[k]} / site ${t[k]}`); }
    if (diff.length) fail('drift', diff.slice(0, 10)); });

  await check('12. site/media/manifest.json lists every picture and clip, each file exists, alt text present', () => {
    const dir = path.join(ROOT, 'site/media'), man = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
    const listed = new Set(Object.values(man.files).flatMap(f => Object.keys(f.bytes || {})));
    const onDisk = fs.readdirSync(dir).filter(f => f !== 'manifest.json');
    const miss = onDisk.filter(f => !listed.has(f)), gone = [...listed].filter(f => !onDisk.includes(f)), noAlt = Object.entries(man.files).filter(([, f]) => !f.alt).map(([k]) => k);
    const big = Object.entries(man.files).filter(([, f]) => f.clip).flatMap(([, f]) => Object.entries(f.bytes)).filter(([, n]) => n > 1.5 * 1048576);
    if (miss.length || gone.length || noAlt.length || big.length) fail('', { miss, gone, noAlt, big }); });

  await check('Page weight: first screen on a phone under 1.2 MB; the whole page with every clip under 6 MB', async () => {
    // first screen on a phone: everything the page fetches before anyone scrolls (bodies as served)
    const { p, ctx } = await open({ width: 390, height: 844 }); await p.reload({ waitUntil: 'networkidle0' }); await sleep(800);
    const got = await p.evaluate(() => [location.href, ...performance.getEntriesByType('resource').map(e => e.name)]); await ctx.close();
    let first = 0; for (const u of new Set(got)) { if (!u.startsWith(SITE)) continue; let f = decodeURIComponent(u.slice(SITE.length).split(/[?#]/)[0]) || 'index.html'; try { first += fs.statSync(path.join(ROOT, f)).size; } catch (e) {} }
    const dir = path.join(ROOT, 'site/media'), man = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
    // whole page on a desktop: each picture once (AVIF, else WebP), each clip once (MP4) with its poster, fonts, CSS, JS
    let all = 0; for (const [k, f] of Object.entries(man.files)) { if (!/-(2080|1280|920)$/.test(k)) continue; const by = f.bytes; const pick = n => Object.entries(by).find(([x]) => x.endsWith(n)); const e = f.clip ? [pick('.mp4'), pick('-poster.webp')] : [pick('.avif') || pick('.webp')]; for (const x of e) if (x) all += x[1]; }
    for (const f of ['brand/site.css', 'brand/tokens.css', 'brand/site.js', 'index.html', 'app/vendor/fonts/InterVariable.woff2', 'app/vendor/fonts/InstrumentSerif-Regular.woff2']) all += fs.statSync(path.join(ROOT, f)).size;
    console.log(`      first load on a phone ${(first / 1024).toFixed(0)} KB; whole page ${(all / 1048576).toFixed(2)} MB`);
    if (first > 1.2 * 1048576 || all > 6 * 1048576) fail('too heavy', { first, all }); });

  await b.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  console.log('11. Lighthouse is not installed here (no npm installs for the site): the page-weight and layout-shift checks above stand in for it.');
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
