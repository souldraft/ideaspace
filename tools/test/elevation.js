// #59: one shadow and corner scale. Every resting surface uses --elev-1, menus and popovers --elev-2, dialogs --elev-3;
// cards rest at --elev-1 and fade in --elev-2 on a ::before layer when hovered or selected (no box-shadow transition).
// Also checks the CSS files: no raw drop shadow is left in app.css. Usage: node test/elevation.js [appUrl]
const puppeteer = require('puppeteer-core'), fs = require('fs'), path = require('path');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const check = async (name, fn) => { try { const r = await fn(); results.push([r !== false, name, '']); } catch (e) { results.push([false, name, e.message]); } };
  await check('app.css has no raw drop shadows left (all use the --elev tokens)', async () => {
    const css = fs.readFileSync(path.join(__dirname, '../../app/css/app.css'), 'utf8');
    const raw = (css.match(/box-shadow:[^;}]*/g) || []).filter(s => /\d(px)? [\d.]+px [1-9][\d.]*px rgba/.test(s));
    if (raw.length) throw new Error(raw.join(' | ')); return true; });
  for (const theme of ['light', 'dark']) {
    const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
    await p.setRequestInterception(true); p.on('request', r => /^(http:\/\/localhost|data:|blob:)/.test(r.url()) ? r.continue() : r.abort());
    await p.evaluateOnNewDocument(t => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.previews', 'off'); localStorage.setItem('ideaspace.theme', t); }, theme);
    await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
    const tok = n => p.evaluate(n => { const d = document.createElement('div'); d.style.boxShadow = `var(${n})`; document.body.appendChild(d); const v = getComputedStyle(d).boxShadow; d.remove(); return v; }, n);
    const E1 = await tok('--elev-1'), E2 = await tok('--elev-2'), E3 = await tok('--elev-3');
    const sh = sel => p.evaluate(s => { const e = document.querySelector(s); return e ? getComputedStyle(e).boxShadow : null; }, sel);
    await check(`${theme}: the rail, zoom pill, spaces bar and minimap rest at --elev-1`, async () => {
      const r = {}; for (const s of ['#tools', '#zoompill', '#spaces', '#minimap']) r[s] = await sh(s);
      const bad = Object.entries(r).filter(([k, v]) => v !== null && v !== E1); if (bad.length) throw new Error(JSON.stringify({ E1, bad })); return true; });
    await check(`${theme}: a card rests at --elev-1; hover fades in a ::before at --elev-2 (opacity only, no box-shadow transition)`, async () => {
      const id = await p.evaluate(() => { const c = makeCard('note', cur, { x: 200, y: 200, text: 'Lift me' }); save(); render(); return c.id; }); await sleep(300);
      const sel = `.card[data-id="${id}"]`;
      const before = await p.evaluate(s => { const e = document.querySelector(s), cs = getComputedStyle(e), pb = getComputedStyle(e, '::before'); return { shadow: cs.boxShadow, trans: cs.transitionProperty, op: pb.opacity, pshadow: pb.boxShadow, ptrans: pb.transitionProperty }; }, sel);
      const box = await (await p.$(sel)).boundingBox(); await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await sleep(400);
      const hov = await p.evaluate(s => getComputedStyle(document.querySelector(s), '::before').opacity, sel);
      await p.mouse.move(5, 500); await sleep(400);
      const ok = before.shadow.startsWith(E1) && before.op === '0' && before.pshadow === E2 && !/box-shadow|all/.test(before.trans) && before.ptrans === 'opacity' && hov === '1';
      if (!ok) throw new Error(JSON.stringify({ before, hov, E1: E1.slice(0, 40) })); return true; });
    await check(`${theme}: a selected card keeps the --elev-2 layer on`, async () => {
      const r = await p.evaluate(() => { const c = children(cur).find(x => x.type === 'note'); select(c.id); const e = document.querySelector(`.card[data-id="${c.id}"]`); return getComputedStyle(e, '::before').opacity; });
      await p.waitForFunction(() => getComputedStyle(document.querySelector('.card.sel'), '::before').opacity === '1', { timeout: 4000 }).catch(() => {}); /* the fade's end, however busy the computer */ const after = await p.evaluate(() => getComputedStyle(document.querySelector('.card.sel'), '::before').opacity);
      await p.evaluate(() => select(null)); return after === '1'; });
    await check(`${theme}: the ··· menu is at --elev-2 and a dialog at --elev-3, with --r-m and --r-l corners`, async () => {
      await p.click('#moreBtn'); await sleep(250); const m = await p.evaluate(() => { const e = document.querySelector('#moreMenu'), cs = getComputedStyle(e); return [cs.boxShadow, cs.borderRadius]; });
      await p.keyboard.press('Escape'); await p.evaluate(() => openSettings()); await sleep(300);
      const d = await p.evaluate(() => { const e = document.querySelector('.modal'), cs = getComputedStyle(e); return [cs.boxShadow, cs.borderRadius]; });
      await p.evaluate(() => document.querySelectorAll('.modal-bg').forEach(x => x.remove()));
      if (!(m[0] === E2 && m[1] === '12px' && d[0] === E3 && d[1] === '18px')) throw new Error(JSON.stringify({ m, d })); return true; });
    await check(`${theme}: no page errors`, () => errors.length === 0 || (() => { throw new Error(errors.join(' | ')); })());
    await p.close();
  }
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  await b.close(); process.exit(results.every(r => r[0]) ? 0 : 1);
})();
