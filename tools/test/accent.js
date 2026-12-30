// #58: one accent job. Orange (ember) is only on Present, the active tab, the keyboard focus ring and the text caret.
// Walks the visible screen in several states and lists every element painted ember (background, border, outline,
// box-shadow or text). Usage: node test/accent.js [appUrl] [--list]
const puppeteer = require('puppeteer-core');
const APP = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'http://localhost:8765/app/', LIST = process.argv.includes('--list');
const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const check = async (name, fn) => { try { const r = await fn(); results.push([r !== false, name, '']); } catch (e) { results.push([false, name, e.message]); } };
  for (const theme of ['dark', 'light']) {
    const p = await b.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
    await p.setRequestInterception(true); p.on('request', r => /^(http:\/\/localhost|data:|blob:)/.test(r.url()) ? r.continue() : r.abort());
    await p.evaluateOnNewDocument(t => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.previews', 'off'); localStorage.setItem('ideaspace.theme', t); }, theme);
    await p.setViewport({ width: 1300, height: 860 }); await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1500);
    // Every visible element painted in an ember-like orange (hue 10–30°, saturated, not dark). Red (Live, danger) is not ember.
    const scan = () => p.evaluate(() => {
      const ember = c => { const m = /rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)/.exec(c); if (!m) return false; const [r, g, b0] = [+m[1], +m[2], +m[3]], a = m[4] == null ? 1 : +m[4]; if (a < .25) return false;
        const mx = Math.max(r, g, b0), mn = Math.min(r, g, b0); if (mx < 120 || mx - mn < 90) return false; let h = 0; const d = mx - mn;
        if (mx === r) h = 60 * (((g - b0) / d) % 6); else if (mx === g) h = 60 * ((b0 - r) / d + 2); else h = 60 * ((r - g) / d + 4); if (h < 0) h += 360; return h >= 12 && h <= 32; };
      const out = [];
      for (const el of document.querySelectorAll('body *')) {
        if (el.closest('svg') && el.tagName !== 'svg') continue;
        const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight) continue;
        const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || +cs.opacity === 0) continue;
        const hits = [];
        if (ember(cs.backgroundColor)) hits.push('bg');
        if (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && ember(cs.outlineColor)) hits.push('outline');
        if (['Top', 'Right', 'Bottom', 'Left'].some(s => cs['border' + s + 'Style'] !== 'none' && parseFloat(cs['border' + s + 'Width']) > 0 && ember(cs['border' + s + 'Color']))) hits.push('border');
        if (cs.boxShadow !== 'none' && (cs.boxShadow.match(/rgba?\([^)]*\)/g) || []).some(ember)) hits.push('shadow');
        if (el.childNodes.length && [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && ember(cs.color)) hits.push('text');
        if (el.tagName === 'svg' && (ember(cs.stroke) || ember(cs.fill) || ember(cs.color))) hits.push('icon');
        const foc = el === document.activeElement && el.matches(':focus-visible') ? ' (focus)' : ''; const nm = e => e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + [...e.classList].join('.'); if (hits.length) out.push((el.id || el.classList.length ? nm(el) : nm(el.parentElement) + ' > ' + el.tagName.toLowerCase()) + ' [' + hits.join(',') + ']' + foc);
      }
      return out; });
    // Allowed: Present, the active tab, the logo mark (the brand), and the ring on the element that has keyboard focus.
    const allowed = s => /^#presentBtn|^button\.vbtn\.ttab\.on|^span\.hlpill\.tabpill|^#presentBtn > |^span\.t\b|^#logo > i|\(focus\)|^button\.bgcol\.on \[shadow\]/.test(s); // .bgcol.on: the ring on the chosen canvas colour, the one selection VISION 6c lets be orange
    const states = [
      ['Board, nothing selected', async () => {}],
      ['a card selected', async () => { await p.evaluate(() => { const c = children(cur)[0]; if (c) select(c.id); }); }],
      // #54: selected shapes and drawings had a dashed orange box, and so did a card something is dragged onto
      ...['shape', 'draw'].map(type => ['a selected ' + type, async () => { await p.evaluate(t => { const c = makeCard(t, cur, { x: 500, y: 420, w: 160, h: 100, shape: 'rect', pts: [[5, 5], [80, 60]] }); window._t54 = c.id; save(); render(); select(c.id); }, type); await sleep(300);
        const m = await p.evaluate(() => { const s = getComputedStyle(document.querySelector(`#canvas .card[data-id="${_t54}"]`)); return [s.outlineStyle, s.boxShadow]; }); if (m[0] !== 'dashed' || m[1] !== 'none') throw new Error('not one dashed box: ' + m.join(' / ')); }]),
      ['a card under something dragged', async () => { await p.evaluate(() => { select(null); markDrop(_t54); }); if (await p.evaluate(() => getComputedStyle(document.querySelector('#canvas .card.drop')).outlineStyle) !== 'solid') throw new Error('the card does not show it takes the drop'); }],
      ['nothing dragged any more', async () => { await p.evaluate(() => { markDrop(null); delete S.cards[_t54]; save(); render(); const c = children(cur)[0]; if (c) select(c.id); }); }],
      ['the ··· menu open', async () => { await p.evaluate(() => select(null)); await p.click('#moreBtn'); }],
      ['Settings open', async () => { await p.keyboard.press('Escape'); await p.evaluate(() => openSettings()); }],
      ['Draw tool on', async () => { await p.evaluate(() => { document.querySelectorAll('.modal-bg').forEach(m => m.remove()); setMode('pen'); }); }],
      ['Canvas panel open', async () => { await p.evaluate(() => setMode('select')); await p.click('#bgTool'); }],
      ['Map', async () => { await p.evaluate(() => document.querySelectorAll('.pop,.modal-bg').forEach(m => m.remove())); await p.click('#viewSwitch [data-tool-tab="map"]'); }],
      ['Outline', async () => { await p.click('#viewSwitch [data-tool-tab="outline"]'); }],
      ['Page', async () => { await p.click('#viewSwitch [data-tool-tab="page"]'); }],
      ['Slides', async () => { await p.click('#viewSwitch [data-tool-tab="slides"]'); }],
    ];
    for (const [name, go] of states) await check(`${theme}, ${name}: ember only on Present and the active tab`, async () => {
      await go(); await sleep(400); const bad = (await scan()).filter(s => !allowed(s));
      if (LIST) console.log(`-- ${theme} / ${name}:\n   ` + [...new Set(bad)].join('\n   '));
      if (bad.length) throw new Error([...new Set(bad)].slice(0, 12).join(' · ')); return true; });
    await check(`${theme}: a mouse click shows no focus ring; Tab to a button shows the ember ring`, async () => {
      await p.click('#viewSwitch [data-tool-tab="board"]'); await sleep(400);
      await p.click('#moreBtn'); await sleep(200); await p.click('#moreBtn'); await sleep(200); // open and close with the mouse
      const mouse = await p.evaluate(() => { const e = document.querySelector('#moreBtn'), cs = getComputedStyle(e); return document.activeElement === e && ((cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || /241, 90, 36/.test(cs.boxShadow)); });
      await p.evaluate(() => document.querySelector('#shareBtn').focus({ focusVisible: true })); await p.keyboard.down('Shift'); await p.keyboard.press('Tab'); await p.keyboard.up('Shift'); await sleep(100);
      const kb = await p.evaluate(() => { const e = document.activeElement, cs = getComputedStyle(e); /* #99: the ring is --c-accent (ember family; #B93A0E light, #FF9A70 dark), resolved through a probe */ const pr = document.createElement('i'); pr.style.color = 'var(--c-accent)'; document.body.appendChild(pr); const ac = getComputedStyle(pr).color.replace(/^rgba?\(|\)$/g, ''); pr.remove(); const has = c => c.includes(ac); return { id: e.id, ring: (cs.outlineStyle !== 'none' && has(cs.outlineColor)) || has(cs.boxShadow) }; });
      if (mouse || !kb.ring) throw new Error(JSON.stringify({ mouse, kb })); return true; });
    await check(theme + ': the overview map draws the visible area in ink, not orange (#58 follow-up)', async () => {
      const r = await p.evaluate(() => { const seen = []; const proto = CanvasRenderingContext2D.prototype, orig = proto.strokeRect;
      proto.strokeRect = function (...a) { seen.push(String(this.strokeStyle).toLowerCase()); return orig.apply(this, a); };
        toggleMinimap(true); drawMinimap(); proto.strokeRect = orig; return seen; });
      if (!r.length || r.some(c => c === '#f15a24')) throw new Error(JSON.stringify(r)); return true; });
    await p.close();
  }
  for (const [ok, name, err] of results) console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (ok || !err ? '' : '  →  ' + err));
  console.log(`${results.filter(r => r[0]).length} passed, ${results.filter(r => !r[0]).length} failed.`);
  await b.close(); process.exit(results.every(r => r[0]) ? 0 : 1);
})();
