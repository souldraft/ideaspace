// #97: photographs every screen and state (audit-states.js) into docs/screens/audit/ and writes index.html, a grid
// with labels. Every state at 1300 wide in light and dark; a smaller set at 1000, 768 and 390 (light), and 390 dark.
// One browser, one page per width/theme. Usage: node test/audit-shots.js [appUrl]
const fs = require('fs'), path = require('path');
const puppeteer = require('puppeteer-core');
const { openApp, reset, STATES, SUBSET, sleep } = require('./audit-states');
const APP = process.argv[2] || 'http://localhost:8765/app/';
const OUT = path.join(__dirname, '..', '..', 'docs', 'screens', 'audit');

const RUNS = [
  { width: 1300, dark: false, states: STATES.map(s => s.id) },
  { width: 1300, dark: true, states: STATES.map(s => s.id) },
  { width: 1000, dark: false, states: SUBSET },
  { width: 768, dark: false, states: SUBSET },
  { width: 390, dark: false, states: SUBSET },
  { width: 390, dark: true, states: SUBSET.slice(0, 4) },
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  for (const f of fs.readdirSync(OUT)) if (f.endsWith('.png')) fs.unlinkSync(path.join(OUT, f));
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const shots = [], failed = [];
  for (const run of RUNS) {
    const { p, ctx, ev, errors } = await openApp(b, APP, run);
    for (const id of run.states) {
      const st = STATES.find(s => s.id === id), file = `${id}-${run.width}-${run.dark ? 'dark' : 'light'}.png`;
      try {
        const n = errors.length;
        await st.setup(p, ev, sleep); await sleep(250);
        await p.screenshot({ path: path.join(OUT, file) });
        shots.push({ file, label: st.label, width: run.width, theme: run.dark ? 'dark' : 'light', err: errors.slice(n).join(' | ') });
      } catch (e) { failed.push(`${file}: ${e.message.split('\n')[0]}`); }
      await reset(p, ev);
    }
    await ctx.close();
  }
  await b.close();
  // index.html: static markup, labels as plain text (escaped)
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const groups = [...new Set(shots.map(s => `${s.width} ${s.theme}`))];
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Ideaspace screenshot audit</title>
<style>body{font:14px/1.5 system-ui,sans-serif;margin:24px;background:#f6f3ec;color:#1f1d1a}h1{font-size:22px}h2{font-size:17px;margin-top:32px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:16px}figure{margin:0;background:#fff;border:1px solid #ddd5c4;border-radius:8px;padding:8px}
img{width:100%;height:auto;display:block;border-radius:4px}figcaption{font-size:13px;margin-top:6px}</style></head><body>
<h1>Ideaspace screenshot audit</h1>
<p>Made by tools/test/audit-shots.js (run <code>npm run audit</code> in tools/; the PNGs are not kept in git). ${shots.length} screenshots: every state at 1300 px wide in light and dark; a smaller set (${esc(SUBSET.join(', '))}) at 1000, 768 and 390 px; the first four of those at 390 px in dark. Demo content only.</p>
${groups.map(g => `<h2>${esc(g.replace(' ', ' px, '))}</h2>
<div class="grid">
${shots.filter(s => `${s.width} ${s.theme}` === g).map(s => `<figure><a href="${esc(s.file)}"><img src="${esc(s.file)}" alt="${esc(s.label)}, ${s.width} px, ${s.theme}" loading="lazy"></a><figcaption>${esc(s.label)}</figcaption></figure>`).join('\n')}
</div>`).join('\n')}
</body></html>
`;
  fs.writeFileSync(path.join(OUT, 'index.html'), html);
  const withErr = shots.filter(s => s.err);
  console.log(`${shots.length} screenshots written to docs/screens/audit/, plus index.html.`);
  if (withErr.length) console.log('Page errors during: ' + withErr.map(s => `${s.file} (${s.err.slice(0, 120)})`).join('; '));
  if (failed.length) console.log('Could not photograph: ' + failed.join('; '));
  process.exit(shots.length >= 30 ? 0 : 1);
})();
