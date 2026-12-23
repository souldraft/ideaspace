// #60: hover, press and focus states. Usage: node test/states.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.setRequestInterception(true); p.on('request', r => /^(http:\/\/localhost|data:|blob:)/.test(r.url()) ? r.continue() : r.abort());
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.previews', 'off'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ids = await p.evaluate(() => { const a = makeCard('note', cur, { x: 2600, y: 200, text: 'Hover me' }), c = makeCard('note', cur, { x: 2900, y: 200, text: 'Under' }); save(); render(); return [a.id, c.id]; });
  await p.evaluate(id => document.querySelector(`.card[data-id="${id}"]`).scrollIntoView({ block: 'center', inline: 'center' }), ids[0]); await sleep(400);
  const S = id => `.card[data-id="${id}"]`, center = async id => { const bx = await (await p.$(S(id))).boundingBox(); return [bx.x + bx.width / 2, bx.y + 20]; };
  const st = id => p.evaluate(s => { const e = document.querySelector(s); return { tr: getComputedStyle(e).translate, op: getComputedStyle(e, '::before').opacity }; }, S(id));
  await check('Pointing at a card lifts it 2px and fades in the --elev-2 layer', async () => {
    const [x, y] = await center(ids[0]); await p.mouse.move(x, y); await sleep(450); const r = await st(ids[0]); await p.mouse.move(5, 600); await sleep(450); const back = await st(ids[0]);
    if (!(r.tr === '0px -2px' && r.op === '1' && back.tr === 'none' && back.op === '0')) throw new Error(JSON.stringify({ r, back })); return true; });
  await check('While a card is dragged, no card lifts (not the dragged one, not the one under it)', async () => {
    const [x, y] = await center(ids[0]); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 40, y + 10, { steps: 4 });
    const [x2, y2] = await center(ids[1]); await p.mouse.move(x2, y2, { steps: 6 }); await sleep(300);
    const r = await p.evaluate(() => [...document.querySelectorAll('#canvas .card')].filter(e => getComputedStyle(e).translate !== 'none').map(e => e.dataset.id));
    const dragging = await p.evaluate(() => !!document.querySelector('.card.dragging'));
    await p.mouse.up(); await sleep(300); await p.evaluate(() => { undo && undo(); select(null); });
    if (!(dragging && r.length === 0)) throw new Error(JSON.stringify({ dragging, r })); return true; });
  await check('A card being typed in does not lift', async () => {
    await p.evaluate(() => select(null)); await sleep(200);
    const [x, y] = await center(ids[1]); await p.mouse.click(x, y, { clickCount: 2 }); await sleep(400);
    const typing = await p.evaluate(s => document.querySelector(s).classList.contains('typing'), S(ids[1])); await p.mouse.move(x, y + 5); await sleep(350);
    const r = await st(ids[1]); await p.keyboard.press('Escape'); await p.evaluate(() => { document.activeElement.blur(); select(null); }); await sleep(200);
    if (!(typing && r.tr === 'none')) throw new Error(JSON.stringify({ typing, r })); return true; });
  await check('Pressing a toolbar button scales it to .97; it springs back on release', async () => {
    const bx = await (await p.$('#zoomIn, #zoompill button')).boundingBox(); await p.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await p.mouse.down(); await sleep(200);
    const down = await p.evaluate(() => { const e = document.querySelector('#zoompill button:active'); return e && getComputedStyle(e).transform; }); await p.mouse.up(); await sleep(600);
    const up = await p.evaluate(() => getComputedStyle(document.querySelector('#zoompill button')).transform);
    await p.evaluate(() => setZoom(1));
    if (!(down === 'matrix(0.97, 0, 0, 0.97, 0, 0)' && (up === 'none' || up === 'matrix(1, 0, 0, 1, 0, 0)'))) throw new Error(JSON.stringify({ down, up })); return true; });
  await check('Hovering a top-bar button gives it the --sel-bg tint, with a background-colour transition', async () => {
    const bx = await (await p.$('#settingsBtn')).boundingBox(); await p.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await sleep(400);
    const r = await p.evaluate(() => { const cs = getComputedStyle(document.querySelector('#settingsBtn')), d = document.createElement('i'); d.style.background = 'var(--sel-bg)'; document.body.appendChild(d); const want = getComputedStyle(d).backgroundColor; d.remove(); return { bg: cs.backgroundColor, want, tp: cs.transitionProperty }; });
    await p.mouse.move(5, 600);
    if (!(r.bg === r.want && /background-color/.test(r.tp))) throw new Error(JSON.stringify(r)); return true; });
  await check('Focus ring: a mouse click shows none; Tab shows --focus-ring', async () => {
    await p.click('#moreBtn'); await sleep(200); await p.click('#moreBtn'); await sleep(250); // open and close with the mouse
    const m = await p.evaluate(() => document.activeElement.id + ' ' + getComputedStyle(document.querySelector('#moreBtn')).boxShadow);
    await p.evaluate(() => document.querySelector('#moreBtn').focus()); await p.keyboard.press('Tab'); await sleep(150);
    const k = await p.evaluate(() => ({ id: document.activeElement.id, sh: getComputedStyle(document.activeElement).boxShadow }));
    const ring = await p.evaluate(() => { const e = document.createElement('i'); e.style.color = 'var(--c-accent)'; document.body.append(e); const c = getComputedStyle(e).color; e.remove(); return c; }); // the theme's own ring colour
    if (!(!m.includes(ring) && / none$/.test(m) && k.sh.includes(ring) && /0px 0px 0px 4px/.test(k.sh))) throw new Error(JSON.stringify({ m, k })); return true; });
  await check('On a touch screen (no hover), pointing does not lift cards', async () => {
    const t2 = await b.newPage(); await t2.setRequestInterception(true); t2.on('request', r => /^(http:\/\/localhost|data:|blob:)/.test(r.url()) ? r.continue() : r.abort());
    await t2.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.previews', 'off'); });
    await t2.setViewport({ width: 900, height: 800, isMobile: true, hasTouch: true }); await t2.goto(APP, { waitUntil: 'load' }); await sleep(1500);
    const r = await t2.evaluate(() => matchMedia('(hover:hover)').matches);
    const bx = await (await t2.$('#canvas .card')).boundingBox(); await t2.mouse.move(bx.x + bx.width / 2, bx.y + 20); await sleep(350);
    const t = { tr: await t2.evaluate(() => getComputedStyle(document.querySelector('#canvas .card')).translate) }; await t2.close();
    if (!(r === false && t.tr === 'none')) throw new Error(JSON.stringify({ r, t })); return true; });
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  await b.close(); process.exit(results.every(r => r[0]) ? 0 : 1);
})();
