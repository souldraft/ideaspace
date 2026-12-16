// #72: connectors draw in, the target card shows where the line joins, a selected line has a halo. Usage: node test/connector-motion.js [appUrl]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/'; const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.setRequestInterception(true); p.on('request', r => /^(http:\/\/localhost|data:|blob:)/.test(r.url()) ? r.continue() : r.abort());
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('saveme.previews', 'off'); localStorage.setItem('ideaspace.checkUpdates', '0'); });
  await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }); await sleep(800);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const ids = await p.evaluate(async () => { const bd = makeCard('board', cur, { title: 'Line test' }); save(); openBoard(bd.id); await new Promise(r => setTimeout(r, 300));
    const a = makeCard('note', cur, { x: 80, y: 120, text: 'From' }), c = makeCard('note', cur, { x: 640, y: 160, text: 'To' }), d = makeCard('note', cur, { x: 640, y: 460, text: 'Other' });
    save(); render(); setZoom(1); $('#wrap').scrollLeft = 0; $('#wrap').scrollTop = 0; return { a: a.id, c: c.id, d: d.id }; });
  await sleep(600);
  await check('A new connector draws in (a mask path runs stroke-dashoffset over --dur-3); at the end the mask is gone and the line keeps its own style', async () => {
    const r = await p.evaluate(async (a, c) => { const id = addConn(a, c); save(); drawConns();
      const ln = () => document.querySelector(`.conn[data-id="${id}"] .ln`), mp = () => document.querySelector(`#drawin-${id} path`);
      const an = mp() ? mp().getAnimations() : [], kf = an[0] && an[0].effect.getKeyframes(); await new Promise(r => setTimeout(r, 60));
      const mid = mp() ? parseFloat(getComputedStyle(mp()).strokeDashoffset) : -1, masked = ln().getAttribute('mask');
      drawConns(); const kept = mp() ? mp().getAnimations().length : 0; // a redraw picks it up
      await new Promise(r => setTimeout(r, dur(3) + 150));
      return { n: an.length, has: !!(kf && kf[0].strokeDashoffset), mid, masked, kept, endMask: ln().getAttribute('mask'), endEl: !!document.querySelector(`#drawin-${id}`), ms: an[0] && an[0].effect.getTiming().duration, d3: dur(3) }; }, ids.a, ids.c);
    if (!(r.n === 1 && r.has && r.mid > 0 && /drawin/.test(r.masked) && r.kept === 1 && r.endMask === null && !r.endEl && r.ms === r.d3)) throw new Error(JSON.stringify(r)); return true; });
  await check('While dragging a connector end, the card under the pointer shows its four connection points and the selection ring', async () => {
    await p.hover(`#canvas .card[data-id="${ids.a}"]`); await sleep(350); // the "+" slides in on hover
    const h = await p.evaluate(id => { const r = document.querySelector(`#canvas .card[data-id="${id}"] .cnh.r`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, ids.a);
    await p.mouse.move(h.x, h.y); await p.mouse.down();
    const t = await p.evaluate(id => { const r = document.querySelector(`#canvas .card[data-id="${id}"]`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, ids.d);
    await p.mouse.move(h.x + 40, h.y + 20, { steps: 4 }); await p.mouse.move(t.x, t.y, { steps: 10 }); await sleep(100);
    const on = await p.evaluate(id => { const el = document.querySelector(`#canvas .card[data-id="${id}"]`); return { ring: getComputedStyle(el).outlineStyle, dots: [...el.querySelectorAll('.cnh')].filter(d => { const cs = getComputedStyle(d); return cs.display !== 'none' && +cs.opacity > 0.5; }).length }; }, ids.d);
    await p.mouse.up(); await sleep(200);
    const after = await p.evaluate((a, d) => ({ joined: Object.values(S.conns).some(k => k.from === a && k.to === d), connecting: document.body.classList.contains('connecting') }), ids.a, ids.d);
    if (!(on.ring === 'solid' && on.dots === 4 && after.joined && !after.connecting)) throw new Error(JSON.stringify({ on, after })); return true; });
  await check('A selected connector gets a soft ember halo (a wider stroke at 25 %) under the line', async () => {
    const r = await p.evaluate((a, c) => { const id = Object.values(S.conns).find(k => k.from === a && k.to === c).id; selectConn(id);
      const g = document.querySelector(`.conn[data-id="${id}"]`), h = g.querySelector('.halo'), cs = h && getComputedStyle(h);
      const out = { halo: !!h, first: g.firstElementChild === h, op: cs && cs.strokeOpacity, w: cs && cs.strokeWidth, col: cs && cs.stroke, ember: getComputedStyle(document.body).getPropertyValue('--c-ember').trim() };
      selectConn(null); out.gone = !g.isConnected ? !document.querySelector(`.conn[data-id="${id}"] .halo`) : false; return out; }, ids.a, ids.c);
    if (!(r.halo && r.first && r.op === '0.25' && r.w === '10px' && r.gone)) throw new Error(JSON.stringify(r)); return true; });
  await check('Reduced motion: a new connector is solid at once (no draw-in)', async () => {
    const n = await p.evaluate((c, d) => { setMotionPref('reduce'); const id = addConn(c, d); save(); drawConns(); const k = document.querySelector(`.conn[data-id="${id}"] .ln`).getAnimations().length; setMotionPref('device'); return k; }, ids.c, ids.d);
    if (n !== 0) throw new Error(String(n)); return true; });
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  await b.close(); process.exit(results.every(r => r[0]) ? 0 : 1);
})();
