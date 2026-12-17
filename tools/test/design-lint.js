// #97: design lint. Opens the audit states (audit-states.js) at 1300 light, 1300 dark and 390 light (or --widths=390,768) and reports:
//  1. text contrast below 4.5:1 (3:1 for 18px+ or 14px+ bold);
//  2. focus ring or control border below 3:1 against what is behind it;
//  3. clickable elements smaller than 24×24 (44×44 at 390 wide);
//  4. interface font sizes outside the type scale (12, 13, 15, 18, 24, 32 px; user card and slide text excluded);
//  5. the page scrolling sideways at 390 wide.
// For now it only reports (exit 0). After #98 and #99 land, run with --fail to exit 1 when anything is found.
// Usage: node test/design-lint.js [appUrl] [--fail]
const puppeteer = require('puppeteer-core');
const { openApp, reset, STATES, sleep } = require('./audit-states');
const APP = process.argv.slice(2).find(a => !a.startsWith('--')) || 'http://localhost:8765/app/';
const FAIL = process.argv.includes('--fail'), ALL = process.argv.includes('--all');
// --fail-rules=contrast,nontext: exit 1 only when those rules find something (#99 makes contrast and borders strict)
const FAIL_RULES = ((process.argv.find(a => a.startsWith('--fail-rules=')) || '').split('=')[1] || '').split(',').filter(Boolean);
const SCALE = [12, 13, 15, 18, 24, 32];
const W = (process.argv.find(a => a.startsWith('--widths=')) || '').slice(9);   // #103: --widths=390,768 (light) for the device pass
const RUNS = W ? W.split(',').map(w => ({ width: +w, dark: false })) : [{ width: 1300, dark: false }, { width: 1300, dark: true }, { width: 390, dark: false }];
const TOUCH = w => w <= 800;   // phone and tablet widths ask for 44px targets

// runs in the page: returns offenders for the current screen
function inspect(min, scale) {
  const parse = s => { if (!s) return null; let m = s.match(/rgba?\(([^)]+)\)/); if (m) { const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }; } m = s.match(/color\(srgb ([^)]+)\)/); if (m) { const v = m[1].split(/[ /]+/).filter(Boolean).map(Number); return { r: v[0] * 255, g: v[1] * 255, b: v[2] * 255, a: v.length > 3 ? v[3] : 1 }; } return null; };
  const lum = c => { const f = x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const over = (top, bot) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 });
  // the solid colour behind an element: blend backgrounds up the tree (images and gradients are skipped: unknown)
  // #99: the active tool tab sits on a sliding highlight (.hlpill, a sibling behind it), not on its parent's background
  const pillBg = el => { const hp = el.closest('.haspill'); if (!hp || !el.closest('.on, .active')) return null; const pill = hp.querySelector(':scope > .hlpill'); const c = pill && parse(getComputedStyle(pill).backgroundColor); return c && c.a >= 1 ? c : null; };
  // text on a shape card sits on the SVG shape's fill, which no CSS background shows
  const shapeBg = el => { const c = el.closest('.card.shape'); const sh = c && c.querySelector('.shp [fill]:not([fill="none"]):not([fill="transparent"])'); const f = sh && parse(getComputedStyle(sh).fill); return f && f.a >= 1 ? f : null; };
  const bgOf = el => { const pb = pillBg(el) || shapeBg(el); if (pb) return pb; const layers = []; for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.backgroundImage !== 'none' && !/gradient/.test(cs.backgroundImage)) return null;
      if (/gradient/.test(cs.backgroundImage)) { const cols = (cs.backgroundImage.match(/(rgba?\([^)]+\)|color\(srgb [^)]+\))/g) || []).map(parse).filter(Boolean);
        if (cols.length) { const g = cols.reduce((a, c) => ({ r: a.r + c.r / cols.length, g: a.g + c.g / cols.length, b: a.b + c.b / cols.length, a: a.a + c.a / cols.length }), { r: 0, g: 0, b: 0, a: 0 }); if (g.a > 0) { layers.push(g); if (g.a >= 0.99) break; } } }
      const c = parse(cs.backgroundColor); if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break; } }
    let c = { r: 255, g: 255, b: 255, a: 1 }; for (let i = layers.length - 1; i >= 0; i--) c = over(layers[i], c); return c; };
  const vis = e => { const r = e.getBoundingClientRect(); if (!r.width || !r.height || r.bottom < 0 || r.right < 0 || r.top > innerHeight || r.left > innerWidth) return false; const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && +cs.opacity > 0.05; };
  const name = e => { const id = e.id ? '#' + e.id : '', cl = typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : ''; const t = (e.getAttribute('aria-label') || e.title || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30); return `${e.tagName.toLowerCase()}${id}${cl}${t ? ` "${t}"` : ''}`; };
  const user = e => !!e.closest('.card .md, .card textarea, .card .tdx, .card .ttl, .dkc, .dkcanvas, .mpnode .mtx, .olrow .oltx, .olrow .oltext, .pgbody, .pres .slide, #present');
  const out = { contrast: [], nontext: [], target: [], font: [], sideways: [] };
  const all = [...document.querySelectorAll('body *')].filter(e => !e.closest('svg') && vis(e));
  for (const e of all) {
    const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    const cs = getComputedStyle(e);
    // range, colour, checkbox and radio inputs show no text (#99: the Opacity slider was reported at 1.17:1)
    if (own || (/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName) && !/^(range|color|checkbox|radio)$/.test(e.type))) {
      const fg = parse(cs.color), bg = bgOf(e);
      /* text made transparent on purpose (the Automatic colour swatch shows its A with ::after) is not text */ if (fg && bg && fg.a > 0) { const size = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700, need = size >= 18 || (size >= 14 && bold) ? 3 : 4.5; const r = ratio(over(fg, bg), bg);
        if (r < need) out.contrast.push(`${name(e)} ${r.toFixed(2)}:1 (needs ${need})`); }
      if (!user(e)) { const px = Math.round(parseFloat(cs.fontSize) * 10) / 10; if (!scale.includes(px)) out.font.push(`${name(e)} ${px}px`); }
    }
    const click = e.matches('button, a[href], [role="button"], input:not([type="hidden"]), select, [tabindex]:not([tabindex="-1"])') && !e.matches('p a, li a, .md a') && !e.disabled;
    // #103: content that zooms with the board, a map or a slide is the document, not the chrome, and so are text lines
    // you type into in an outline or a page (WCAG 2.5.8's inline exception); their controls (card bar, ⊕) still count
    const zoomed = (!!e.closest('#canvas .card') && !e.closest('.ctb, .cplus')) || !!e.closest('.mpnode, .dkcanvas, #present .slide, #present .card, .pres .slide, .lk-title')
      || (e.matches('input:not([type="checkbox"]):not([type="radio"]), textarea, [contenteditable]') && !!e.closest('.pgbody, .olrow'));
    if (click && !zoomed) { const r = e.getBoundingClientRect(); if (r.width < min - 0.5 || r.height < min - 0.5) out.target.push(`${name(e)} ${Math.round(r.width)}×${Math.round(r.height)}`);
      const bw = parseFloat(cs.borderTopWidth), bc = parse(cs.borderTopColor);
      if (bw >= 1 && bc && bc.a > 0 && e.matches('input, select, textarea')) { const bg = bgOf(e.parentElement || e); if (bg) { const r2 = ratio(over(bc, bg), bg); if (r2 < 3) out.nontext.push(`border ${name(e)} ${r2.toFixed(2)}:1`); } } }
  }
  const se = document.scrollingElement; if (se.scrollWidth > se.clientWidth + 1) out.sideways.push(`page ${se.scrollWidth}px wide in ${se.clientWidth}px`);
  return out;
}

// focus ring: Tab through the first controls and check the ring colour against what is behind the control
function ringCheck() {
  const parse = s => { if (!s) return null; let m = s.match(/rgba?\(([^)]+)\)/); if (m) { const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }; } m = s.match(/color\(srgb ([^)]+)\)/); if (m) { const v = m[1].split(/[ /]+/).filter(Boolean).map(Number); return { r: v[0] * 255, g: v[1] * 255, b: v[2] * 255, a: v.length > 3 ? v[3] : 1 }; } return null; };
  const lum = c => { const f = x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const f = document.activeElement; if (!f || f === document.body) return null;
  // typing in a card: the card's selection ring is the focus indicator (#99)
  const e = f.matches('textarea, input, [contenteditable]') && f.closest('.card') || f;
  const cs = getComputedStyle(e); let ring = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 ? parse(cs.outlineColor) : null;
  let rings = []; if (!ring && cs.boxShadow !== 'none') rings = (cs.boxShadow.match(/(rgba?\([^)]+\)|color\(srgb [^)]+\))/g) || []).map(parse).filter(c => c && c.a >= 0.5);
  if (!ring && !rings.length) return { el: e.tagName.toLowerCase() + (e.id ? '#' + e.id : ''), none: true };
  let bg = null; for (let x = e.parentElement; x; x = x.parentElement) { const c = parse(getComputedStyle(x).backgroundColor); if (c && c.a >= 1) { bg = c; break; } }
  bg = bg || { r: 255, g: 255, b: 255 };
  // a ring made of several layers (a gap in the page colour, then the ring): the clearest layer is what shows
  if (!ring) ring = rings.reduce((best, c) => !best || ratio(c, bg) > ratio(best, bg) ? c : best, null);
  return { el: e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + ((e.getAttribute('aria-label') || e.title) ? ` "${(e.getAttribute('aria-label') || e.title).slice(0, 24)}"` : ''), ratio: ratio(ring, bg) };
}

(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const found = { contrast: new Map(), nontext: new Map(), target: new Map(), font: new Map(), sideways: new Map() };
  const add = (rule, item, where) => { const m = found[rule]; if (!m.has(item)) m.set(item, new Set()); m.get(item).add(where); };
  for (const run of RUNS) {
    const tag = `${run.width} ${run.dark ? 'dark' : 'light'}`;
    const { p, ctx, ev } = await openApp(b, APP, run);
    // focus rings on the board's own controls
    await p.mouse.click(5, run.width <= 800 ? 400 : 500).catch(() => {});
    for (let i = 0; i < 14; i++) { await p.keyboard.press('Tab'); await sleep(60); const r = await ev(ringCheck); if (r && (r.none || r.ratio < 3)) add('nontext', `focus ring ${r.el} ${r.none ? 'none' : r.ratio.toFixed(2) + ':1'}`, tag); }
    for (const st of STATES) {
      try { await st.setup(p, ev, sleep); await sleep(200);
        const o = await ev(inspect, TOUCH(run.width) ? 44 : 24, SCALE);
        for (const rule of Object.keys(o)) for (const item of o[rule]) add(rule, item, `${st.id} ${tag}`);
      } catch (e) { console.log(`(could not check ${st.id} at ${tag}: ${e.message.split('\n')[0]})`); }
      await reset(p, ev);
    }
    await ctx.close();
  }
  await b.close();
  const titles = { contrast: 'Text contrast below 4.5:1 (3:1 large)', nontext: 'Focus ring / control border below 3:1', target: 'Clickable smaller than 24×24 (44×44 at 390)', font: 'Font size outside the type scale (12/13/15/18/24/32)', sideways: 'Sideways scroll at 390 wide' };
  let total = 0;
  console.log('Design lint report (#97)' + (FAIL ? '' : ' — report only, not failing yet'));
  for (const rule of Object.keys(found)) {
    const m = found[rule]; total += m.size;
    console.log(`\n== ${titles[rule]}: ${m.size}`);
    [...m.entries()].sort((a, b) => b[1].size - a[1].size).slice(0, ALL ? 1e9 : 15).forEach(([item, where]) => console.log(`  ${item}  [${where.size} screen${where.size > 1 ? 's' : ''}, e.g. ${ALL ? [...where].join('; ') : [...where][0]}]`));
    if (!ALL && m.size > 15) console.log(`  … and ${m.size - 15} more`);
  }
  console.log(`\n${total} distinct offenders.`);
  const strict = FAIL_RULES.reduce((a, r) => a + (found[r] ? found[r].size : 0), 0);
  if (FAIL_RULES.length) console.log(strict ? `FAIL  ${strict} offender(s) in ${FAIL_RULES.join(', ')}` : `PASS  No offenders in ${FAIL_RULES.join(', ')}. 1 passed, 0 failed.`);
  process.exit((FAIL && total) || strict ? 1 : 0);
})();
