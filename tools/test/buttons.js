// #102: one main button at most. For every audit state (and the start and New board dialogs), each visible dialog,
// panel or bar has 0 or 1 visible primary (.pri) buttons, and a danger button is last in its group.
// Usage: node test/buttons.js [appUrl] [--report]
const puppeteer = require('puppeteer-core');
const { openApp, reset, STATES, sleep } = require('./audit-states');
const APP = process.argv[2] || 'http://localhost:8765/app/', REPORT = process.argv.includes('--report');
const EXTRA = [
  { id: 'start', label: 'Start screen', setup: async (p, ev) => { await ev(() => typeof openStart === 'function' && openStart()); await sleep(600); } },
  { id: 'newboard', label: 'New board dialog', setup: async (p, ev) => { await ev(() => newBoardDialog()); await sleep(600); } },
  { id: 'ask', label: 'A question dialog', setup: async (p, ev) => { await ev(() => { ask('Name this', 'Name'); }); await sleep(500); } },
  { id: 'trash', label: 'Trash with an item', setup: async (p, ev) => { await ev(() => { const n = makeCard('note', __audit.full, { x: 900, y: 600, text: 'Old note' }); n.trashed = Date.now(); save(); openTrash(); }); await sleep(600); } },
];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const { p, ev } = await openApp(b, APP, { width: 1300, dark: false });
  const bad = [];
  for (const st of [...STATES, ...EXTRA]) {
    try { await st.setup(p, ev, sleep); } catch (e) { bad.push(`${st.id}: setup failed ${e.message}`); continue; }
    const r = await ev(() => {
      const vis = e => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > 0 && r.width > 0 && r.height > 0; };
      const out = [];
      const boxes = [...document.querySelectorAll('.modal, dialog[open], .panel, .sheet, #stylePanel, .pop, .ctb, #mselbar, .slimbar, #topbar, .tvhead, .tvempty, .dkempty, #startScreen')].filter(vis);
      for (const c of boxes) {
        if (boxes.some(o => o !== c && o.contains(c) && o.matches('.modal, dialog[open], #startScreen'))) continue; // counted with its dialog
        const pri = [...c.querySelectorAll('.pri, .btn.primary')].filter(vis);
        if (c.matches('.modal, dialog[open]') && pri.length) for (const x of [...c.querySelectorAll('button.btn')].filter(vis)) if (/^(Cancel|Close|No thanks)$/.test(x.textContent.trim()) && !x.matches('.tert')) out.push(`${c.className.split(' ')[0]}: “${x.textContent.trim()}” beside a main button is not text-only`);
        if (pri.length > 1) out.push(`${c.id || c.className.split(' ')[0]}: ${pri.length} main buttons (${pri.map(x => (x.textContent || x.title).trim().slice(0, 24)).join(' | ')})`);
        for (const g of new Set([...c.querySelectorAll('.danger, .btn.danger')].filter(vis).map(d => d.parentElement))) {
          const kids = [...g.children].filter(vis).filter(x => x.matches('button, .btn, .mitem')); const last = kids[kids.length - 1];
          if (last && !last.matches('.danger') && kids.some(k => k.matches('.danger'))) out.push(`${c.id || c.className.split(' ')[0]}: danger not last (${(last.textContent || '').trim().slice(0, 24)} after it)`);
        }
      }
      return out;
    });
    for (const x of r) bad.push(`${st.id}: ${x}`);
    await reset(p, ev).catch(() => {}); await ev(() => { document.querySelectorAll('.modal .x, .modal [data-close]').forEach(x => x.click()); }).catch(() => {}); await p.keyboard.press('Escape'); await sleep(250);
  }
  await b.close();
  for (const x of bad) console.log('OFFENDER  ' + x);
  console.log(bad.length ? `${bad.length} offenders.` : 'PASS  Every dialog, panel and bar has at most one main button, danger last. 1 passed, 0 failed.');
  process.exit(bad.length && !REPORT ? 1 : 0);
})();
