// Note headings: a heading line above a note's text. Usage: node test/note-headings.js [appUrl] [screenshotDir]
const path = require('path'), fs = require('fs'), puppeteer = require('puppeteer-core');
const APP = process.argv[2] || 'http://localhost:8765/app/', SHOTS = process.argv[3];
const sleep = ms => new Promise(r => setTimeout(r, ms)); const results = [];
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const p = await b.newPage(); const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.evaluateOnNewDocument(() => { localStorage.setItem('saveme.seenHowTo', '1'); localStorage.setItem('ideaspace.seenStart', '1'); });
  await p.setViewport({ width: 1300, height: 820 });
  await p.goto(APP, { waitUntil: 'load' }); await sleep(1300);
  const check = async (name, fn) => { const n = errors.length; try { const r = await fn(); results.push([r !== false && errors.length === n, name, errors.slice(n).join(' | ')]); } catch (e) { results.push([false, name, e.message]); } };
  const shot = async n => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, n) }); } };
  await p.evaluate(async () => { const bd = makeCard('board', cur, { title: 'Headings' }); save(); openBoard(bd.id); await new Promise(r => setTimeout(r, 300));
    window.__a = makeCard('note', cur, { x: 420, y: 300, w: 260, text: 'An old note without a heading' }).id;
    window.__b = makeCard('note', cur, { x: 760, y: 300, w: 260, title: 'Research', text: 'Read three papers\nWrite a summary', color: 'yellow' }).id;
    addConn(window.__a, window.__b); save(); render(); });
  await check('Old notes look the same: an empty heading is hidden until the note is selected', () => p.evaluate(() => {
    const h = document.querySelector(`.card[data-id="${__a}"] .nhead`); const hidden = getComputedStyle(h).display === 'none';
    select(__a); const shown = getComputedStyle(h).display !== 'none'; select(null); return hidden && shown;
  }));
  await check('A note with a heading shows it in bold above the text', () => p.evaluate(() => { const h = document.querySelector(`.card[data-id="${__b}"] .nhead`); return h.value === 'Research' && getComputedStyle(h).display !== 'none' && +getComputedStyle(h).fontWeight >= 700; }));
  await shot('headings-board.png');
  await check('Typing a heading saves it; Enter moves to the text', async () => {
    await p.evaluate(() => select(__a)); await p.click(`.card[data-id="${await p.evaluate(() => __a)}"] .nhead`);
    await p.keyboard.type('Idea'); await p.keyboard.press('Enter'); await sleep(150);
    return p.evaluate(() => S.cards[__a].title === 'Idea' && document.activeElement.tagName === 'TEXTAREA' && document.activeElement.closest('.card').dataset.id === __a);
  });
  await check('Arrow up at the start of the text goes back to the heading', async () => { await p.keyboard.press('ArrowUp'); await sleep(80); return p.evaluate(() => document.activeElement.classList.contains('nhead')); });
  await shot('headings-editing.png');
  await check('Undo removes the heading', async () => { await p.evaluate(() => { document.activeElement.blur(); checkpoint(); undo(); }); await sleep(200); return p.evaluate(() => !S.cards[__a].title); });
  await check('Search and Find use the heading', async () => {
    const s = await p.evaluate(() => { $('#q').value = 'research'; runSearch(); return $('#results').innerText.toLowerCase().includes('research'); });
    await p.evaluate(() => { $('#q').value = ''; $('#results').hidden = true; });
    return s;
  });
  await check('Exports use the heading as the title (Markdown, Word blocks)', () => p.evaluate(() => { const bl = docBlocks(cur, false).find(x => x.id === __b); const md = toMarkdown(docBlocks(cur, false)); return bl.head === 'Research' && bl.titled && /Research/.test(md) && /Read three papers/.test(md); }));
  await check('Page view shows and edits the heading', async () => {
    await p.evaluate(() => togglePage(true)); await sleep(300);
    const ok = await p.evaluate(() => [...document.querySelectorAll('.pnhead')].some(i => i.value === 'Research'));
    await shot('headings-page-view.png'); await p.evaluate(() => togglePage(false)); return ok;
  });
  await check('Slide thumbnails / pictures keep the heading text', () => p.evaluate(() => { const cl = liteClone(); const i = cl.querySelector(`.card[data-id="${__b}"] .nhead`); return i && i.getAttribute('value') === 'Research'; }));
  await check('Share link and board file keep the heading', () => p.evaluate(() => sanitizeCard(S.cards[__b]).title === 'Research' && boardFilePayload(cur).cards.find(c => c.id === __b).title === 'Research'));
  await check('Dark mode: heading readable on the paper note', async () => { await p.evaluate(() => toggleTheme(true)); await sleep(150); await shot('headings-dark.png'); const col = await p.evaluate(() => getComputedStyle(document.querySelector(`.card[data-id="${__b}"] .nhead`)).color); await p.evaluate(() => toggleTheme(false)); return col === 'rgb(36, 34, 31)'; });
  await check('Link card: heading line appears when selected, typing saves it', async () => {
    const id = await p.evaluate(() => { const l = makeCard('link', cur, { x: 420, y: 520, w: 300, url: 'https://example.com/', title: 'Example site' }); save(); render(); select(l.id); window.__l = l.id; return l.id; });
    await sleep(150);
    const shown = await p.evaluate(() => getComputedStyle(document.querySelector(`.card[data-id="${__l}"] .chead`)).display !== 'none');
    await p.click(`.card[data-id="${id}"] .chead`); await p.keyboard.type('Portfolio'); await p.keyboard.press('Enter'); await sleep(150);
    await p.evaluate(() => select(null)); await sleep(100);
    const kept = await p.evaluate(() => { const h = document.querySelector(`.card[data-id="${__l}"] .chead`); return S.cards[__l].heading === 'Portfolio' && S.cards[__l].title === 'Example site' && getComputedStyle(h).display !== 'none'; });
    await shot('headings-link.png');
    return shown && kept;
  });
  await check('Link without a heading looks the same as before', () => p.evaluate(() => { const l = makeCard('link', cur, { x: 800, y: 520, w: 300, url: 'https://example.org/', title: 'Plain' }); save(); render(); return getComputedStyle(document.querySelector(`.card[data-id="${l.id}"] .chead`)).display === 'none'; }));
  await check('Picture card: heading works too', () => p.evaluate(() => { const m = makeCard('image', cur, { x: 80, y: 520, w: 260, src: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', heading: 'Moodboard' }); save(); render(); const h = document.querySelector(`.card[data-id="${m.id}"] .chead`); return h.value === 'Moodboard' && getComputedStyle(h).display !== 'none'; }));
  await check('Link and picture headings: search, Markdown, text, web page, page view', async () => {
    const r = await p.evaluate(async () => { const bl = docBlocks(cur, false); const md = toMarkdown(bl), tx = toText(bl), html = await toHtmlDoc(bl);
      $('#q').value = 'portfolio'; runSearch(); const sr = $('#results').innerText.toLowerCase().includes('portfolio'); $('#q').value = ''; $('#results').hidden = true;
      return { md: /Portfolio/.test(md) && /Moodboard/.test(md), tx: /Portfolio — Example site/.test(tx), html: /<b class="ttl">Portfolio<\/b>/.test(html), sr }; });
    await p.evaluate(() => togglePage(true)); await sleep(300);
    const pv = await p.evaluate(() => [...document.querySelectorAll('.pnhead')].some(i => i.value === 'Portfolio'));
    await p.evaluate(() => togglePage(false));
    if (!(r.md && r.tx && r.html && r.sr && pv)) throw new Error(JSON.stringify(Object.assign(r, { pv })));
    return true;
  });
  await check('Word export with link and picture headings builds', () => p.evaluate(async () => { const blob = await toDocx(docBlocks(cur, false)); return blob.size > 1000; }));
  await b.close();
  results.forEach(([ok, n, w]) => console.log((ok ? 'PASS  ' : 'FAIL  ') + n + (w && !ok ? '  →  ' + w : '')));
  const f = results.filter(r => !r[0]).length; console.log(`\n${results.length - f} passed, ${f} failed.`); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
