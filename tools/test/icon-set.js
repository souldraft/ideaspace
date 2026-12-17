// #101: one icon set. Visits the audit states (audit-states.js) and the rail, and lists
//  1. emoji or arrow/symbol glyphs inside interface controls (buttons, menu items, labels, tabs) — user content is allowed;
//  2. icon-only buttons (no visible text) without an aria-label.
// Usage: node test/icon-set.js [appUrl]
const puppeteer = require('puppeteer-core');
const { openApp, reset, STATES, sleep } = require('./audit-states');
const APP = process.argv[2] || 'http://localhost:8765/app/';

function scan() {
  // emoji (pictographs, dingbats, misc symbols) and the arrow / box glyphs the old interface used as icons
  const BAD = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{2190}-\u{21FF}\u{27F0}-\u{27FF}\u{2900}-\u{297F}\u{25A0}-\u{25FF}\u{2261}\u{2630}\u{FE0F}]/u;
  const user = e => !!e.closest('.card .md, .card textarea, .card .tdx, .card .ttl, .card .cicon, .card .lk-title, .card .lk-desc, .dkc, .dkcanvas, .dkthumb, .mpnode, .olrow .oltx, .pgbody, .pres .slide, #present, .iconpick, .emojipick, .bdrow .bdt, .crumb .ctitle, [data-user]');
  const vis = e => { const r = e.getBoundingClientRect(); if (!r.width || !r.height) return false; const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0; };
  const name = e => { const id = e.id ? '#' + e.id : '', cl = typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : ''; return e.tagName.toLowerCase() + id + cl; };
  const out = [];
  const ctrls = document.querySelectorAll('button, [role=menuitem], [role=tab], [role=button], .mitem, .xrow, label, .tbbtn, a.btn, summary');
  for (const e of ctrls) {
    if (!vis(e) || user(e)) continue;
    // the control's own text, without text inside user-content children
    let t = ''; const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { if (!user(n.parentElement) && !n.parentElement.closest('select, option')) t += n.nodeValue; }   // option text = board / space names (user content)
    const m = t.match(BAD); if (m) out.push({ rule: 'glyph', el: name(e), ch: m[0], text: t.trim().slice(0, 40) });
    if (e.tagName === 'BUTTON' || e.getAttribute('role') === 'button') {
      const vt = t.replace(/\s+/g, '').length;
      if (!vt && !(e.getAttribute('aria-label') || '').trim() && !e.getAttribute('aria-labelledby')) out.push({ rule: 'no-label', el: name(e), title: e.title || '' });
    }
  }
  return out;
}

(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const seen = new Map();
  for (const run of [{ width: 1300, dark: false }, { width: 390, dark: false }]) {
    const { p, ev } = await openApp(b, APP, run);
    for (const st of STATES) {
      try { await st.setup(p, ev, sleep); await sleep(300); } catch (e) { console.log(`(state ${st.id} at ${run.width}: ${e.message.slice(0, 80)})`); }
      for (const o of await p.evaluate(scan)) { const k = o.rule + ' ' + o.el + ' ' + (o.ch || o.title); if (!seen.has(k)) seen.set(k, { ...o, where: `${st.id}@${run.width}` }); }
      try { await reset(p, ev); } catch {}
    }
    await p.browserContext().close();
  }
  await b.close();
  const list = [...seen.values()];
  for (const o of list) console.log(`${o.rule.padEnd(9)} ${o.el}  ${o.ch ? '“' + o.ch + '” in “' + o.text + '”' : 'title=' + JSON.stringify(o.title)}  (${o.where})`);
  console.log(`${list.length ? 'FAIL' : 'PASS'}  ${list.filter(o => o.rule === 'glyph').length} glyph offenders, ${list.filter(o => o.rule === 'no-label').length} icon-only buttons without aria-label`);
  console.log(`${list.length ? 0 : 1} passed, ${list.length ? 1 : 0} failed.`);
  process.exit(list.length ? 1 : 0);
})();
