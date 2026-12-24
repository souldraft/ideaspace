// #138: the Chrome Web Store pictures (1280×800), taken from the real extension on a made-up travel page.
// Usage: node tools/store-shots.js [appUrl]   (the app must be served from this computer) → docs/store/store-*.png
const K = require('./test/clip-kit.js'), { sleep, until, look, pill, press, view } = K, fs = require('fs'), path = require('path'), http = require('http');
const APP = process.argv[2] || 'http://localhost:8765/app/', OUT = path.join(__dirname, '../docs/store'), PIC = f => fs.readFileSync(path.join(__dirname, 'site-demo', f));
const W = 1080, H = 640;
const PAGES = {
  '/beaches': ['Quiet beaches in the south', 'A short guide to calm beaches, tide times and sunset spots.', 'beach.jpg', 'Maya Lind', '2026-11-02'],
  '/fort': ['Walk to the old fort', 'An easy hour along the cliffs, with the best view at the end.', 'fort.jpg', 'Tom Reyes', '2026-10-18'],
  '/market': ['The morning market', 'What to buy, when to go and where to have breakfast.', 'market.jpg', 'Maya Lind', '2026-09-27'],
};
const html = ([t, d, pic, by, day]) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${t}</title><link rel="icon" href="/icon.svg"><meta property="og:site_name" content="Slow Travel Notes"><meta property="og:image" content="/${pic}"><meta name="description" content="${d}"><meta name="author" content="${by}"><meta property="article:published_time" content="${day}">
<style>body{margin:0;font:18px/1.65 Georgia,serif;color:#23302f;background:#fff}header{font:600 15px/1 "Segoe UI",sans-serif;padding:20px 48px;border-bottom:1px solid #e4e8e6;color:#1d5a5e}main{padding:26px 48px;max-width:640px}h1{font-size:38px;line-height:1.15;margin:0 0 10px}small{color:#5b6967;font:14px "Segoe UI",sans-serif}img{width:640px;height:270px;object-fit:cover;border-radius:6px;margin:18px 0 6px;display:block}p{margin:12px 0}</style></head>
<body><header>Slow Travel Notes</header><main><h1>${t}</h1><small>${by}</small><img src="/${pic}" alt=""><p id="q">The best hour is just before sunset, when the day trips have gone.</p><p>${d} At low tide there is a wide, firm path along the water. Bring water, a hat and good shoes.</p></main></body></html>`;
const frame = (title, sub, shot) => `<!DOCTYPE html><html><head><meta charset="utf-8"><style>@font-face{font-family:Inter;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(__dirname, '../extension/fonts/InterVariable.woff2')).toString('base64')});font-weight:100 900}
body{margin:0;width:1280px;height:800px;overflow:hidden;background:#F6EFE4;font-family:Inter;color:#241d16;text-align:center}h1{font-size:42px;line-height:1.1;letter-spacing:-.02em;margin:36px 0 10px}p{font-size:20px;margin:0 0 28px;color:#5c5148}img{width:${W}px;border-radius:14px;border:1px solid #dfd3c1;box-shadow:0 24px 60px rgba(60,40,20,.22)}</style></head><body><h1>${title}</h1><p>${sub}</p><img src="data:image/png;base64,${shot}"></body></html>`;
(async () => {
  const s = http.createServer((q, r) => { const f = q.url.slice(1); if (PAGES[q.url]) { r.writeHead(200, { 'Content-Type': 'text/html' }); return r.end(html(PAGES[q.url])); } if (/^\w+\.jpg$/.test(f)) { r.writeHead(200, { 'Content-Type': 'image/jpeg' }); return r.end(PIC(f)); } if (f === 'icon.svg') { r.writeHead(200, { 'Content-Type': 'image/svg+xml' }); return r.end('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="8" fill="#1d5a5e"/></svg>'); } r.writeHead(404); r.end(); });
  await new Promise(r => s.listen(0, '127.0.0.1', r)); const at = `http://127.0.0.1:${s.address().port}`;
  const x = await K.launch(APP, { defaultViewport: { width: W, height: H, deviceScaleFactor: 2 } }), { b, w, ext } = x;
  const app = async () => { const p = await b.newPage(); await p.evaluateOnNewDocument(() => { for (const k of ['saveme.seenHowTo', 'ideaspace.seenStart', 'ideaspace.tourDone']) localStorage.setItem(k, '1'); localStorage.setItem('ideaspace.checkUpdates', '0'); }); await p.goto(APP); await p.waitForFunction(() => typeof started !== 'undefined' && started, { timeout: 30000 }); return p; };
  const go = async u => { const p = await b.newPage(); await p.goto(at + u); await p.bringToFront(); await sleep(200); return p; };
  const hit = async p => { await p.bringToFront(); await ext.triggerAction(p); await until(async () => { const v = await view(p); return v && v.save; }); await sleep(500); };
  const make = async (name, title, sub, p) => { const shot = await p.screenshot({ encoding: 'base64' }), f = await b.newPage(); await f.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 }); await f.setContent(frame(title, sub, shot)); await f.evaluate(() => document.fonts.ready); await sleep(150); await f.screenshot({ path: path.join(OUT, name + '.png') }); await f.close(); await p.bringToFront(); };
  const a = await app();
  await a.evaluate(async () => { toggleTheme(false); const sp = firstSpace(); for (const [title, icon] of [['Trip to Goa', '🌴'], ['Recipes', '🍲'], ['Reading list', '📚']]) { const c = makeCard('board', sp, { title, icon }); if (title === 'Trip to Goa') S.lastSave = c.id; } await saveNow(); });
  await a.close();
  const p = await go('/beaches'); await hit(p); 
  const pick = async (p, name) => { await press(p, '.more'); await until(async () => (await view(p)).list.some(t => t.includes(name)), 15000); await sleep(400); };
  await pick(p, 'Trip to Goa'); await p.keyboard.type('goa'); await sleep(200); await p.keyboard.press('Enter');
  if (!(await until(async () => /Goa/.test((await view(p)).save), 4000))) throw new Error('board not chosen: ' + (await view(p)).save); await sleep(300);
  await make('store-1-panel', 'Clip any page to your boards', 'Title, picture, author and date, in a small panel on the page. Alt+Shift+S.', p);
  await pick(p, 'Trip to Goa'); await make('store-2-boards', 'Straight to the right board', 'Search your boards, or make a new one without leaving the page.', p); await p.keyboard.press('Escape');
  for (const u of ['/fort', '/market']) { const q = await go(u); await hit(q); if (u === '/market') { await press(q, '.save'); console.log((await until(async () => { const v = await view(q); return v && (v.done || v.say); }, 20000))); } }
  const q = await go('/beaches'); await q.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.getElementById('q')); getSelection().addRange(r); scrollTo(0, 150); }); await sleep(300);
  await hit(q); await q.keyboard.press('Escape'); await sleep(400); await q.evaluate(() => dispatchEvent(new PointerEvent('pointerup', { bubbles: true })));
  console.log('pill', await until(() => pill(q, r => !!r.querySelector('button')), 3000)); await sleep(300); await make('store-3-quote', 'Select a line, keep the quote', 'Click “+ Ideaspace” and the quote is saved with its source.', q);
  const c = await app(); await c.evaluate(async () => { const g = Object.values(S.cards).find(c => c.title === 'Trip to Goa'); let i = 0; for (const k of Object.values(S.cards).filter(k => k.board === g.id)) { k.x = 24 + 310 * i++; k.y = 40; k.url = 'https://slowtravel.example/' + i; k.icon = ''; } makeCard('note', g.id, { x: 24, y: 430, w: 280, text: 'Five days by the sea\nKeep it slow and simple', color: 'yellow' }); await saveNow(); openBoard(g.id); render(); }); await sleep(1500);
  await make('store-4-saved', 'Find it again on a visual board', 'Your clips become cards you can move, connect and present.', c);
  await x.close(); s.close();
})().catch(e => { console.error(e); process.exit(1); });
