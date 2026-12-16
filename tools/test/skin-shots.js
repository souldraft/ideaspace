// Screenshots for the visual skin (slice 4A): 1440x900 dark and light, a full board, an empty board, phone width.
// Usage: node test/skin-shots.js [appUrl] <outDir> [prefix]
const path = require('path'), fs = require('fs'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', OUT = process.argv[3], PRE = process.argv[4] || '';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  for (const theme of ['dark', 'light']) {
    const ctx = await b.createBrowserContext(), p = await ctx.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message));
    await p.setViewport({ width: 1440, height: 900 });
    await p.evaluateOnNewDocument(t => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); localStorage.setItem('ideaspace.nagSnooze', JSON.stringify({ home: Date.now() + 9e9, demo: Date.now() + 9e9 })); if (t === 'light') localStorage.setItem('ideaspace.theme', 'light'); }, theme);
    await p.goto(APP, { waitUntil: 'load' }); await p.waitForFunction(() => typeof S !== 'undefined' && S && S.cards, { timeout: 30000 }).catch(() => {}); await sleep(1600);
    await p.screenshot({ path: path.join(OUT, `${PRE}${theme}-welcome.png`) });
    await p.evaluate(async () => {
      S.cards.demo = { id: 'demo', type: 'board', board: 'home', x: 900, y: 420, w: 180, z: 1, created: Date.now(), title: 'Product launch', icon: '🚀' };
      const add = (id, type, x, y, o) => { S.cards[id] = Object.assign({ id, type, board: 'demo', x, y, w: 240, z: 5, created: Date.now() }, o); };
      add('n1', 'note', 80, 90, { color: 'yellow', title: 'Launch idea', text: 'A calmer way to plan launches — one board, many views.' });
      add('n2', 'note', 420, 60, { color: 'white', title: 'Audience', text: 'Small teams who plan on whiteboards today.' });
      add('n3', 'note', 420, 260, { color: 'white', title: 'Message', text: 'Your ideas, kept on your device.' });
      add('t1', 'todo', 760, 80, { title: 'Before launch', items: [{ id: 'a', t: 'Write the page', d: true }, { id: 'b', t: 'Record a demo', d: false }, { id: 'c', t: 'Tell early users', d: false }] });
      add('l1', 'link', 760, 330, { url: 'https://developer.mozilla.org/', title: 'MDN Web Docs', desc: 'Resources for developers, by developers.', pv: 1 });
      add('s1', 'shape', 90, 380, { kind: 'diamond', w: 200, h: 130, text: 'Ready?', stroke: '#1e1e1e', fill: 'none' });
      S.cards.f1 = { id: 'f1', type: 'frame', board: 'demo', x: 1060, y: 60, w: 520, h: 300, z: 0, created: 1, order: 1, title: 'Slide 1' };
      [['n1', 'n2'], ['n1', 'n3'], ['n1', 's1']].forEach(([f, t], i) => { S.conns['c' + i] = { id: 'c' + i, from: f, to: t, head: 'end', color: '#5d5953' }; });
      S.cards.empty = { id: 'empty', type: 'board', board: 'home', x: 1100, y: 420, w: 180, z: 1, created: Date.now(), title: 'Empty board' };
      await saveNow();
    });
    await p.evaluate(() => { location.hash = 'b=demo'; }); await sleep(900);
    await p.screenshot({ path: path.join(OUT, `${PRE}${theme}-full.png`) });
    await p.evaluate(() => select('n1')); await sleep(300);
    await p.screenshot({ path: path.join(OUT, `${PRE}${theme}-selected.png`) });
    await p.evaluate(() => select(null)); await p.click('#moreBtn'); await sleep(250); await p.screenshot({ path: path.join(OUT, `${PRE}${theme}-menu.png`) });
    await p.keyboard.press('Escape'); await p.click('#drawTool'); await sleep(250); await p.screenshot({ path: path.join(OUT, `${PRE}${theme}-draw.png`) }); await p.keyboard.press('Escape');
    await p.evaluate(() => { select(null); location.hash = 'b=empty'; }); await sleep(700);
    await p.screenshot({ path: path.join(OUT, `${PRE}${theme}-empty.png`) });
    await p.evaluate(() => openSettings()); await sleep(500);
    await p.screenshot({ path: path.join(OUT, `${PRE}${theme}-settings.png`) });
    await p.evaluate(() => document.querySelectorAll('.modal-bg').forEach(m => m.remove()));
    if (theme === 'dark') {
      await p.setViewport({ width: 390, height: 844 }); await p.evaluate(() => { location.hash = 'b=demo'; }); await sleep(800);
      await p.screenshot({ path: path.join(OUT, `${PRE}dark-phone.png`) });
    }
    if (p.errors.length) console.log(theme, 'errors:', p.errors.join(' | '));
    await ctx.close();
  }
  await b.close(); console.log('saved to', OUT);
})().catch(e => { console.error(e); process.exit(2); });
