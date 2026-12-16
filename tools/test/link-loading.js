// #64: link and image cards feel alive. The preview service is replaced by the test (2 s delay); nothing leaves the
// machine. Usage: node test/link-loading.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const check = async (name, fn) => { try { const r = await fn(); results.push([r !== false, name, '']); } catch (e) { results.push([false, name, e.message]); } };
  const page = async (reduce) => {
    const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message)); p.errors = errors;
    await p.setRequestInterception(true);
    p.on('request', async r => { const u = r.url();
      if (/^(http:\/\/localhost|data:|blob:)/.test(u)) return r.continue();
      if (/api\.microlink\.io\/\?url=/.test(u)) { await sleep(2000); return r.respond({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ status: 'success', data: { title: 'A real page title', description: 'A short description of the page that runs to about two lines on a card.', image: { url: 'https://img.test/pic.png' } } }) }); }
      if (/img\.test\/pic\.png/.test(u)) return r.respond({ status: 200, contentType: 'image/png', headers: { 'Access-Control-Allow-Origin': '*' }, body: PNG });
      if (/favicon\.ico/.test(u)) return r.respond({ status: 404, body: '' });
      r.abort(); });
    await p.evaluateOnNewDocument(rm => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); if (rm) localStorage.setItem('ideaspace.motion', 'reduce'); }, reduce);
    await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500); return p; };
  const p = await page(false);
  const id = await p.evaluate(() => { const c = makeCard('link', cur, { x: 2600, y: 200, url: 'https://example.com/some-page', title: 'Some page' }); save(); render(); document.querySelector(`.card[data-id="${c.id}"]`).scrollIntoView({ block: 'center', inline: 'center' }); fillPreview(c); return c.id; });
  await sleep(400);
  const st = () => p.evaluate(id => { const el = document.querySelector(`.card[data-id="${id}"]`); const sk = el.querySelector('.lk-skimg'), img = el.querySelector('.lk-img');
    return { h: el.getBoundingClientRect().height, skel: !!sk, anim: sk ? getComputedStyle(sk).animationName : '', lines: el.querySelectorAll('.lk-sklines i').length, img: !!img, imgOp: img ? getComputedStyle(img).opacity : null, imgTr: img ? getComputedStyle(img).transitionProperty : '', letter: el.querySelector('.lk-top .lk-fl') && el.querySelector('.lk-top .lk-fl').textContent, fav: !!el.querySelector('.lk-top img'), desc: !!el.querySelector('.lk-desc'), title: el.querySelector('.lk-title') && el.querySelector('.lk-title').textContent }; }, id);
  const during = await st();
  await check('While the preview loads (2 s), the card shows a shimmering skeleton: picture block and description lines', async () => {
    if (!(during.skel && during.anim === 'shim' && during.lines === 2 && !during.img)) throw new Error(JSON.stringify(during)); return true; });
  await check('When the site icon fails, the top row shows the site\'s first letter in a small square', async () => {
    if (!(during.letter === 'E' && !during.fav)) throw new Error(JSON.stringify(during)); return true; });
  await sleep(2600); const after = await st();
  await check('Then the preview replaces it: picture, real title and description', async () => {
    if (!(!after.skel && after.img && after.desc && after.title === 'A real page title')) throw new Error(JSON.stringify(after)); return true; });
  await check('The card height does not jump by more than 4px when the preview arrives', async () => {
    if (Math.abs(after.h - during.h) > 4) throw new Error(JSON.stringify({ during: during.h, after: after.h })); return true; });
  await check('The picture fades in (opacity transition) and ends fully shown', async () => {
    if (!(/opacity/.test(after.imgTr) && after.imgOp === '1')) throw new Error(JSON.stringify(after)); return true; });
  await check('An image card\'s picture starts hidden and fades in once loaded', async () => {
    const r = await p.evaluate(async () => { const c = makeCard('image', cur, { x: 2950, y: 200, src: 'https://img.test/pic.png' }); save(); render(); const im = document.querySelector(`.card[data-id="${c.id}"] img`); const first = getComputedStyle(im).opacity === '0' || im.classList.contains('ld');
      await new Promise(r => setTimeout(r, 900)); return { first, ld: im.classList.contains('ld'), op: getComputedStyle(im).opacity }; });
    if (!(r.first && r.ld && r.op === '1')) throw new Error(JSON.stringify(r)); return true; });
  await check('No page errors', () => p.errors.length === 0 || (() => { throw new Error(p.errors.join(' | ')); })());
  await p.close();
  const q = await page(true);
  await check('With reduced motion the skeleton is still (no shimmer)', async () => {
    const r = await q.evaluate(async () => { const c = makeCard('link', cur, { x: 2600, y: 200, url: 'https://example.com/b', title: 'B' }); save(); render(); fillPreview(c); await new Promise(r => setTimeout(r, 300)); const sk = document.querySelector(`.card[data-id="${c.id}"] .lk-skimg`); return sk && getComputedStyle(sk).animationName; });
    if (r !== 'none') throw new Error(String(r)); return true; });
  await q.close();
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  await b.close(); process.exit(results.every(r => r[0]) ? 0 : 1);
})();
