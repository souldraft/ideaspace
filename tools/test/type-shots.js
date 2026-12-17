// #98: before/after screenshots of the type scale — the selected note's toolbar, the Style popover and Settings,
// 1300 wide, light. Usage: node test/type-shots.js <appUrl> <outDir>
const fs = require('fs'), path = require('path');
const puppeteer = require('puppeteer-core');
const { openApp, reset, STATES, sleep } = require('./audit-states');
const APP = process.argv[2] || 'http://localhost:8765/app/', OUT = path.resolve(process.argv[3] || 'type-shots');
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const { p, ctx, ev } = await openApp(b, APP, { width: 1300, dark: false });
  for (const id of ['note-selected', 'style-popover', 'settings']) {
    const st = STATES.find(s => s.id === id); if (!st) { console.log('no state', id); continue; }
    await st.setup(p, ev, sleep); await sleep(300);
    await p.screenshot({ path: path.join(OUT, id + '.png') }); console.log('wrote', id);
    await reset(p, ev); await sleep(200);
  }
  await ctx.close(); await b.close();
})();
